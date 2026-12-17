using System;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using System.Net;
using System.Net.Sockets;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Diagnostics;
using System.Web.Script.Serialization;

using System.Globalization;
using System.Windows.Forms;
using System.Reflection;

[assembly:AssemblyTitle("花迹 · Billens")]
[assembly:AssemblyCompany("Doraemon101-kk")]
[assembly:AssemblyProduct("花迹 · Billens")]
[assembly:AssemblyVersion("1.2.0.0")]
[assembly:AssemblyFileVersion("1.2.0.0")]
class Ledger {
 static string root=AppDomain.CurrentDomain.BaseDirectory, dir=Path.Combine(root,"数据");
 static JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=int.MaxValue};
 static string key="/"+Guid.NewGuid().ToString("N")+"/";
 static XNamespace ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
 public class Order {
  public string id,date,status,shop,city,pay,source;
  public long cents;
  public List<object> items=new List<object>();
 }
 static readonly HashSet<string> KnownCities=new HashSet<string>(
  json.Deserialize<Dictionary<string,string[]>>(Resource("cities.json")).Values.SelectMany(names=>names),StringComparer.OrdinalIgnoreCase);
 static string City(string s){
  string name=(s??"").Trim();
  if(KnownCities.Contains(name))return name;
  s=name;
  s=Regex.Replace(s,@"[\s/・·,，\-]+","");
  var m=Regex.Match(s,@"^(北京市?|上海市?|天津市?|重庆市?|香港|澳门|[\u4e00-\u9fa5]{2,15}?(市|自治州|地区|盟))");
  if(!m.Success||Regex.IsMatch(m.Value.Replace("自治区",""),"区|街道|路|小区|小组|楼|村|镇|县|号"))return "";
  return m.Value.Replace("广东省","广东");
 }
 static string ReadCell(XElement c,string[] strings){
  var t=(string)c.Attribute("t");
  var v=(string)c.Element(ns+"v")??"";
  if(t=="s")v=strings[int.Parse(v)];
  if(t=="inlineStr")v=String.Concat(c.Descendants(ns+"t").Select(x=>x.Value));
  return v.Trim();
 }
 static XDocument Xml(ZipArchiveEntry e){
  using(var stream=e.Open()) return XDocument.Load(stream);
 }
 static List<Order> Parse(byte[] data,string file){
  using(var zip=new ZipArchive(new MemoryStream(data))){
   var sst=zip.GetEntry("xl/sharedStrings.xml");
   var strings=sst==null?new string[0]:Xml(sst).Descendants(ns+"si").Select(si=>String.Concat(si.Descendants(ns+"t").Select(t=>t.Value))).ToArray();
   var result=new List<Order>();bool found=false;
   foreach(var sheet in zip.Entries.Where(e=>Regex.IsMatch(e.FullName,@"^xl/worksheets/sheet\d+\.xml$"))){
    var cols=new Dictionary<string,string>(); Order current=null;bool skipping=false;
    foreach(var row in Xml(sheet).Descendants(ns+"row")){
     var cells=row.Elements(ns+"c").ToDictionary(c=>Regex.Match((string)c.Attribute("r"),"^[A-Z]+").Value,c=>ReadCell(c,strings));
     if(cols.Count==0){
      if(!new[]{"订单号","商品名称","实付金额","订单状态"}.All(cells.ContainsValue))continue;
      foreach(var c in cells)cols[c.Value]=c.Key;
      if(cols.ContainsKey("订单提交时间"))cols["订单时间"]=cols["订单提交时间"];
      if(cols.ContainsKey("商品数量"))cols["数量"]=cols["商品数量"];
      if(!cols.ContainsKey("订单时间")||!cols.ContainsKey("数量"))throw new Exception("缺少时间或数量列");
      found=true;continue;
     }
     Func<string,string> field=k=>cols.ContainsKey(k)&&cells.ContainsKey(cols[k])?cells[cols[k]]:"";
     var id=field("订单号");var title=field("商品名称");
     if(id==""&&title==""&&field("实付金额")=="")continue;
     if(id!=""&&(current==null||current.id!=id)){
      var money=Regex.Replace(field("实付金额"),@"[¥￥,\s元]","");
      skipping=Regex.IsMatch(money,@"^[-—*＊]*$");
      if(skipping){current=null;continue;}
      DateTime date;double serial;
      var raw=field("订单时间");
      if(!DateTime.TryParse(raw,CultureInfo.GetCultureInfo("zh-CN"),DateTimeStyles.None,out date)){
       if(!double.TryParse(raw,NumberStyles.Float,CultureInfo.InvariantCulture,out serial))throw new Exception("时间格式异常");
       date=DateTime.FromOADate(serial);
      }
      decimal amount;
      if(!decimal.TryParse(money,NumberStyles.Float,CultureInfo.InvariantCulture,out amount))throw new Exception("金额格式异常");
      current=new Order{id=id,date=date.ToString("yyyy-MM-dd HH:mm:ss"),status=field("订单状态"),shop=field("店铺名称"),pay=field("支付方式"),city=City(field("收货地址")),source=file,cents=checked((long)Math.Round(amount*100,0,MidpointRounding.AwayFromZero))};
      result.Add(current);
     }
     if(skipping)continue;
     if(current==null||title==""||(id==""&&field("订单时间")!=""))throw new Exception("商品行缺少订单信息");
     int qty;
     if(!int.TryParse(field("数量"),out qty))throw new Exception("商品数量异常");
     current.items.Add(new{title=title,qty=qty,sku=field("商品编号"),variant=field("型号款式"),price=field("商品金额")});
    }
   }
   if(!found)throw new Exception("未找到订单表头");
   return result;
  }
 }
 static string snapshot,preference=Path.Combine(root,"花迹.ini");
 static object Scan(string platform){
  var files=new DirectoryInfo(dir).GetFiles().Where(f=>Regex.IsMatch(f.Name,"^"+platform+@"_20[0-9]{2}\.xlsx$",RegexOptions.IgnoreCase)).OrderBy(f=>f.LastWriteTimeUtc).ThenBy(f=>f.Name).ToArray();
  var orders=new Dictionary<string,Order>(); var sources=new List<object>();int duplicates=0;
  foreach(var f in files){
   string error="";
   var rows=new List<Order>();
   try{ rows=Parse(File.ReadAllBytes(f.FullName),f.Name); }
   catch(Exception ex){error=ex.GetType()==typeof(Exception)?ex.Message:"无法读取，请检查文件并重新打开应用";}
   foreach(var o in rows){if(orders.ContainsKey(o.id))duplicates++;orders[o.id]=o;}
   sources.Add(new{name=f.Name,count=rows.Count,time=f.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss"),error=error});
  }
  return new{orders=orders.Values,sources=sources,duplicates=duplicates};
 }
 static string Resource(string name){
  using(var r=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(name)))return r.ReadToEnd();
 }
 static string page,host;
 public class Wall {public string file{get;set;} public string label{get;set;} public string color{get;set;}}
 public class Theme {public Dictionary<string,string[]> reactions{get;set;} public int? helpIcon{get;set;} public string credit{get;set;} public string source{get;set;} public string usage{get;set;} public int version{get;set;} public string name{get;set;} public Wall[] walls{get;set;} public string[] stickers{get;set;} public Dictionary<string,string> logos{get;set;}}
 static string themeDir=Path.Combine(root,"外观");
 static string SkinFolder(){
  var app=new DirectoryInfo(root);
  if(app.Name=="应用"&&app.Parent!=null&&Directory.Exists(Path.Combine(app.Parent.FullName,"皮肤")))
   return Path.Combine(app.Parent.FullName,"皮肤");
  return Path.Combine(root,"皮肤");
 }
 static string skinDir=SkinFolder(), themePath, optionPath=Path.Combine(themeDir,"显示设置.txt");
 static List<string> packs=new List<string>();
 static string selected=Path.Combine(themeDir,"已选皮肤.txt");
 static string helpPath=Path.Combine(themeDir,"启动帮助.txt");
 static void FindPacks(){
  packs.Clear();
  if(!Directory.Exists(skinDir))return;
  foreach(var file in Directory.GetFiles(skinDir,"*.zip").OrderBy(x=>x)){
   try{
    if(new FileInfo(file).Length>34000000)continue;
    using(var z=new ZipArchive(File.OpenRead(file))){
     if(z.GetEntry("theme.json")!=null)packs.Add(file);
    }
   }catch{}
  }
 }
 static string SelectPack(int index){
  try{
   string path=packs[index];
   if(new FileInfo(path).Length>34000000)throw new InvalidDataException();
   var next=ReadPack(File.ReadAllBytes(path));
   var value="1"+options.Substring(1);
   SaveSetting(selected,Encoding.UTF8.GetBytes(Path.GetFileName(path)));
   SaveSetting(optionPath,Encoding.ASCII.GetBytes(value));
   theme=next;themePath=path;options=value;
   return ThemeInfo();
  }catch{return "{\"error\":true}";}
 }
 static Theme theme;
 static string options="0/0/0/1/1/1/22/0";
 static string modFile=Path.Combine(root,"src","tree","tree.mod.html");
 static string modSettings=Path.Combine(themeDir,"tree.ini");
 static readonly int treeSession=Guid.NewGuid().GetHashCode() & int.MaxValue;
 static readonly string encounterFile=Path.Combine(themeDir,"tree-guests.txt");
 static readonly string visitDay=DateTime.Now.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
 static readonly object encounterLock=new object();
 static string[] Encounters(string add){
  lock(encounterLock){
   string[] old=new string[0];
   try{if(File.Exists(encounterFile))old=File.ReadAllLines(encounterFile);}catch(IOException){}catch(UnauthorizedAccessException){}
   if(add==null)return old;
   var merged=old.Concat(add.Split(',')).Distinct().Take(256).ToArray();
   if(!old.SequenceEqual(merged))SaveSetting(encounterFile,Encoding.UTF8.GetBytes(String.Join("\n",merged)));
   return merged;
  }
 }
 static readonly string treePrefsPath=Path.Combine(themeDir,"tree-view.ini");
 static string TreeView(){
  try{
   if(File.Exists(treePrefsPath)){
    var value=File.ReadAllText(treePrefsPath).Trim();
    if(Regex.IsMatch(value,@"^(0|1|3|5|10)/[01a]$"))return value;
   }
  }catch(IOException){}catch(UnauthorizedAccessException){}
  return "5/a";
 }
 // Permanent slot IDs are independent of ledger rows, dates and install location.
 static string galleryDir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Billens","Gallery");
 public class Exhibit {
  public string photo{get;set;}
  public string title{get;set;}
  public string memo{get;set;}
  public string link{get;set;}
  public bool fit{get;set;}
 }
 static string Gallery(string route,string method,StreamReader reader,int length){
  string path=Path.Combine(galleryDir,route.Substring(8)+".json");
  try{
   if(method=="GET")return File.Exists(path)?File.ReadAllText(path,Encoding.UTF8):"{}";
   if(method!="POST"||length<1||length>5000000)return "{\"error\":true}";
   char[] chars=new char[length];
   if(reader.ReadBlock(chars,0,length)!=length)throw new InvalidDataException();
   var value=new string(chars);
   string record="{}";
   if(value!="clear"){
    var item=json.Deserialize<Exhibit>(Encoding.UTF8.GetString(Convert.FromBase64String(value)));
    if(item==null||item.photo==null||!item.photo.StartsWith("data:image/jpeg;base64,")||
       item.title==null||item.title.Length>48||item.memo==null||item.memo.Length>160||
       item.link==null||item.link.Length>150)throw new InvalidDataException();
    var bytes=Convert.FromBase64String(item.photo.Substring(23));
    if(bytes.Length<4||bytes[0]!=255||bytes[1]!=216)throw new InvalidDataException();
    record=json.Serialize(item);
   }
   Directory.CreateDirectory(galleryDir);
   SaveSetting(path,Encoding.UTF8.GetBytes(record));
   return "{\"saved\":true}";
  }catch{return "{\"error\":true}";}
 }


 static string TreeArt(){
  try{
   var file=new FileInfo(Path.Combine(Path.GetDirectoryName(modFile),"visitors.json"));
   if(file.Exists && file.Length<4000000)return File.ReadAllText(file.FullName,Encoding.UTF8);
  }catch(IOException){}catch(UnauthorizedAccessException){}
  return null;
 }
 static string TreeState(bool? enabled,bool seen,bool load){
  bool installed=File.Exists(modFile);
  string previous=File.Exists(modSettings)?File.ReadAllText(modSettings):"10";
  bool active=enabled??previous.StartsWith("1");
  bool played=seen||previous.EndsWith("1");
  if((enabled.HasValue||seen)&&(!active||installed))
   SaveSetting(modSettings,Encoding.ASCII.GetBytes((active?"1":"0")+(played?"1":"0")));
  return json.Serialize(new{view=TreeView(),visitDay=visitDay,encounters=load?Encounters(null):null,session=treeSession,art=load&&installed&&active&&options.StartsWith("1/")?TreeArt():null,installed=installed,active=active&&installed,first=!played,html=load&&installed&&active?File.ReadAllText(modFile,Encoding.UTF8):null});
 }
 static void SaveSetting(string path,byte[] bytes){
  Directory.CreateDirectory(themeDir);
  var tmp=Path.Combine(themeDir,Guid.NewGuid().ToString("N")+".tmp");
  try{
   File.WriteAllBytes(tmp,bytes);
   if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
  }finally{if(File.Exists(tmp))File.Delete(tmp);}
 }
 static byte[] Entry(ZipArchive z,string name,int bound){
  var e=z.GetEntry(name);
  if(e==null||e.Length>bound)throw new InvalidDataException();
  var bytes=new byte[(int)e.Length];
  using(var stream=e.Open()){
   int n=0;
   while(n<bytes.Length){int m=stream.Read(bytes,n,bytes.Length-n);if(m==0)throw new InvalidDataException();n+=m;}
  }
  return bytes;
 }
 static Theme ReadPack(byte[] bytes){
  using(var z=new ZipArchive(new MemoryStream(bytes))){
   if(z.Entries.Count>150)throw new InvalidDataException();
   var meta=json.Deserialize<Theme>(Encoding.UTF8.GetString(Entry(z,"theme.json",65536)));
   if(meta.version!=1||String.IsNullOrWhiteSpace(meta.name)||meta.name.Length>36||meta.walls.Length<1||meta.walls.Length>40||meta.stickers.Length<1||meta.stickers.Length>80)throw new InvalidDataException();
   foreach(var w in meta.walls)if(!Regex.IsMatch(w.color,@"^#[a-fA-F0-9]{6}$")||w.label.Length>30)throw new InvalidDataException();
   int size=0;
   if(meta.logos==null)meta.logos=new Dictionary<string,string>();
   if(meta.logos.Keys.Any(k=>k!="jd"&&k!="tb"))throw new InvalidDataException();
   foreach(var file in meta.walls.Select(w=>w.file).Concat(meta.stickers).Concat(meta.logos.Values)){
    if(!Regex.IsMatch(file,@"^[a-zA-Z0-9_/-]{1,90}\.(jpg|png)$"))throw new InvalidDataException();
    var b=Entry(z,file,6000000);size+=b.Length;
    if(size>64000000||b.Length<16||(file.EndsWith(".png")?!b.Take(8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10}):b[0]!=255||b[1]!=216||b[2]!=255))throw new InvalidDataException();
    using(var im=System.Drawing.Image.FromStream(new MemoryStream(b),false,true)){
     if((long)im.Width*im.Height>20000000)throw new InvalidDataException();
    }
   }
   return meta;
  }
 }
 static string ThemeInfo(){return json.Serialize(new{theme=theme,options=options,packs=packs.Select(x=>Path.GetFileNameWithoutExtension(x)).ToArray(),active=packs.IndexOf(themePath)});}
 static string ImportPack(StreamReader reader,int length){
  try{
   if(length<=0||length>45000000)throw new InvalidDataException();
   var buf=new char[length];
   if(reader.ReadBlock(buf,0,length)!=length)throw new InvalidDataException();
   var bytes=Convert.FromBase64CharArray(buf,0,length);
   var meta=ReadPack(bytes);
   Directory.CreateDirectory(skinDir);
   string name=Regex.Replace(meta.name,@"[^\p{L}\p{N} _-]","_").Trim();
   var path=Path.Combine(skinDir,name+".zip");
   for(int n=2;File.Exists(path);n++){
    if(new FileInfo(path).Length==bytes.Length&&File.ReadAllBytes(path).SequenceEqual(bytes))break;
    path=Path.Combine(skinDir,name+" ("+n+").zip");
   }
   if(!File.Exists(path))SaveSetting(path,bytes);
   FindPacks();
   return SelectPack(packs.IndexOf(path));
  }catch{return "{\"error\":true}";}
 }
 static DateTime last=DateTime.UtcNow;
 static void Serve(TcpClient client){
  using(client){
   client.ReceiveTimeout=2500;client.SendTimeout=5000;
   var stream=client.GetStream();var reader=new StreamReader(stream);
   var line=reader.ReadLine();if(line==null)return;
   var parts=line.Split(' ');if(parts.Length<2||!parts[1].StartsWith(key))return;
   bool ok=false,custom=false;string header;int length=0;
   while(!String.IsNullOrEmpty(header=reader.ReadLine())){
    if(header.StartsWith("Content-Length:",StringComparison.OrdinalIgnoreCase))int.TryParse(header.Substring(15).Trim(),out length);
    if(header.Equals("Host: "+host,StringComparison.OrdinalIgnoreCase))ok=true;
    if(header.Equals("X-Ledger: 1",StringComparison.OrdinalIgnoreCase))custom=true;
   }
   if(!ok)return;
   string route=parts[1].Substring(key.Length),mime="application/json",body="{}";
   byte[] image=null;
   if(route==""){mime="text/html";body=page;}
   else if(custom&&Regex.IsMatch(route,@"^gallery/([1-9]|[1-5][0-9]|60)$"))body=Gallery(route,parts[0],reader,length);
   else if(custom&&parts[0]=="POST"&&(route=="guide/hide"||route=="guide/show")){
    try{
     SaveSetting(helpPath,Encoding.ASCII.GetBytes(route=="guide/hide"?"hide":"show"));
     body="{\"saved\":true}";
    }catch{body="{\"saved\":false}";}
   }
   else if(custom&&route=="theme")body=ThemeInfo();
   else if(custom&&parts[0]=="POST"&&Regex.IsMatch(route,@"^pack/\d{1,5}$"))body=SelectPack(int.Parse(route.Substring(5)));
   else if(custom&&route=="packs"){FindPacks();body=ThemeInfo();}
   else if(custom&&route=="import"&&parts[0]=="POST")body=ImportPack(reader,length);
   else if(custom&&parts[0]=="POST"&&Regex.IsMatch(route,@"^appearance/[01]/[0-9]{1,2}/[0-9]{1,2}/[01]/[01]/[01]/[0-9]{1,2}/[01]$")){
    try{
     var value=route.Substring(11);SaveSetting(optionPath,Encoding.ASCII.GetBytes(value));options=value;body="{\"saved\":true}";
    }catch{body="{\"error\":true}";}
   }
   else if(theme!=null&&Regex.IsMatch(route,@"^asset/((wall|icon)/[0-9]{1,2}|logo/(jd|tb))\?[0-9]+$")){
    try{
     var bits=route.Split('?')[0].Split('/');
     var file=bits[1]=="logo"?theme.logos[bits[2]]:bits[1]=="wall"?theme.walls[int.Parse(bits[2])].file:theme.stickers[int.Parse(bits[2])];
     using(var z=new ZipArchive(File.OpenRead(themePath)))image=Entry(z,file,6000000);
     mime=file.EndsWith(".png")?"image/png":"image/jpeg";
    }catch{return;}
   }
   else if(custom&&parts[0]=="POST"&&Regex.IsMatch(route,@"^tree/view/(0|1|3|5|10)/[01a]$")){
    SaveSetting(treePrefsPath,Encoding.ASCII.GetBytes(route.Substring(10)));body="{\"saved\":true}";
   }
   else if(custom&&parts[0]=="POST"&&Regex.IsMatch(route,@"^tree/meet/(cat|bear|scene)[0-9]{1,4}(,(cat|bear|scene)[0-9]{1,4})?$"))
    body=json.Serialize(Encounters(route.Substring(10)));
   else if(custom&&(route=="tree"||route=="tree/load"))body=TreeState(null,false,route=="tree/load");
   else if(custom&&parts[0]=="POST"&&(route=="tree/on"||route=="tree/off"||route=="tree/seen"))
    body=TreeState(route=="tree/seen"?(bool?)null:route=="tree/on",route=="tree/seen",false);
   else if(custom&&route=="data")body=snapshot;
   else if(custom&&route=="ping")body="{}";
   else if(custom&&parts[0]=="POST"&&(route=="select/tb"||route=="select/jd")){
    try{File.WriteAllText(preference,route.Substring(7));body="{\"saved\":true}";}
    catch{body="{\"saved\":false}";}
   }
   else if(custom&&route=="folder"&&parts[0]=="POST")Process.Start("explorer.exe","\""+dir+"\"");
   else return;
   last=DateTime.UtcNow;
   var bytes=image??Encoding.UTF8.GetBytes(body);
   var head=Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: "+mime+"; charset=utf-8\r\nCache-Control: "+(image==null?"no-store":"private, max-age=86400, immutable")+"\r\nContent-Security-Policy: default-src 'none'; frame-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'\r\nReferrer-Policy: no-referrer\r\nContent-Length: "+bytes.Length+"\r\nConnection: close\r\n\r\n");
   stream.Write(head,0,head.Length);stream.Write(bytes,0,bytes.Length);
  }
 }
 [STAThread] static void Main(string[] args){
  try{
   if(args.Contains("--test"))galleryDir=Path.Combine(root,"test-gallery");
   Directory.CreateDirectory(dir);
   try{
    FindPacks();
    if(File.Exists(selected))themePath=packs.FirstOrDefault(x=>Path.GetFileName(x)==File.ReadAllText(selected));
    if(File.Exists(themePath)&&new FileInfo(themePath).Length<34000000){
     theme=ReadPack(File.ReadAllBytes(themePath));
     var value=File.ReadAllText(optionPath);
     if(Regex.IsMatch(value,@"^[01]/[0-9]{1,2}/[0-9]{1,2}/[01]/[01]/[01]/[0-9]{1,2}/[01]$"))options=value;
    }
   }catch{}
   string platform="tb";
   try{if(File.ReadAllText(preference).Trim()=="jd")platform="jd";}catch(IOException){}catch(UnauthorizedAccessException){}
   bool hideGuide=false;
   try{hideGuide=File.ReadAllText(helpPath).Trim()=="hide";}catch(IOException){}catch(UnauthorizedAccessException){}
   snapshot=json.Serialize(new{hideGuide=hideGuide,version=Assembly.GetExecutingAssembly().GetName().Version.ToString(3),platform=platform,jd=Scan("jd"),tb=Scan("tb")});
   page=Resource("index.html").Replace("/*ICONS*/",Resource("icons.js")+";").Replace("/*APP*/","const BillensCityCatalog="+Resource("cities.json")+";\n"+Resource("season.js")+"\n"+Resource("appearance.js")+"\n"+Resource("app.js")).Replace("/*CSS*/",Resource("style.css")+"\n"+Resource("appearance.css")).Replace("<!--ART-->",Resource("art.svg"));
   var server=new TcpListener(IPAddress.Loopback,0);server.Start();
   host="127.0.0.1:"+((IPEndPoint)server.LocalEndpoint).Port;
   var url="http://"+host+key;
   if(args.Contains("--test"))Console.WriteLine(url);
   else {
    var browser=new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86)+@"\Microsoft\Edge\Application\msedge.exe",Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)+@"\Microsoft\Edge\Application\msedge.exe",Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles)+@"\Google\Chrome\Application\chrome.exe"}.FirstOrDefault(File.Exists);
    if(browser!=null)Process.Start(browser,"--app="+url+" --window-size=1380,910");else Process.Start(url);
   }
   while((DateTime.UtcNow-last).TotalMinutes<10){
    if(server.Pending()){try{Serve(server.AcceptTcpClient());}catch(IOException){}catch(SocketException){}}
    else System.Threading.Thread.Sleep(12);
   }
  }catch(Exception e){if(args.Length>0){Console.Error.WriteLine(e);Environment.ExitCode=1;}else MessageBox.Show(e.Message,"花迹 · Billens");}
 }
}
