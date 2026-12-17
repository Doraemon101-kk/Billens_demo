const {test}=require('node:test')
const assert=require('node:assert/strict')
const {resolve,locate}=require('./season.js')
const date='2024-12-01'
test('每个月南北半球相反，含每月首日和末日',()=>{
 for (let year of [2023,2024]) for(let month=1;month<=12;month++){
  for(let day of [1,new Date(Date.UTC(year,month,0)).getUTCDate()]){
   let date=new Date(Date.UTC(year,month-1,day)).toISOString().slice(0,10)
   for(let [city,seq] of [['广东广州市','冬冬春春春夏夏夏秋秋秋冬'],['澳大利亚悉尼市','夏夏秋秋秋冬冬冬春春春夏']])
    assert.equal(resolve({date,city}).season,seq[month-1]+'季')
  }
 }
})
test('账单日期按原文，时区不改变月份',()=>{
 assert.equal(resolve({date:'2024-03-01T00:01:00+08:00',city:'广东省肇庆市'}).season,'春季')
 assert.equal(resolve({date:'2024-02-29 23:59:59',city:'Melbourne'}).season,'夏季')
 for(const d of ['2023-02-29','2024-13-01','2024-01-00','2024-12-01 24:00:00','',null])assert.equal(resolve({date:d,city:'广州'}).reason,'日期无效')
})
test('半球优先于纬度，纬度优先于城市',()=>{
 assert.equal(resolve({date,city:'广州',latitude:-30}).season,'夏季')
 assert.equal(resolve({date,hemisphere:'北半球',latitude:-30}).season,'冬季')
 for(let latitude of [0,Infinity,-91,NaN,'30'])assert.equal(resolve({date,latitude}).season,null)
})
test('缺失和未知地址不猜测，支持中英文别名',()=>{
 for(let s of ['广东深圳市','广西壮族自治区桂林市','浙江省杭州市','北京市','香港','Singapore'])assert.equal(locate(s),'北半球')
 for(let s of ['墨尔本',' SYDNEY ','奥克兰','Cape Town'])assert.equal(locate(s),'南半球')
 for(let city of [undefined,'','未知市','海外','地球'])assert.equal(resolve({date,city}).reason,'半球未知')
})
