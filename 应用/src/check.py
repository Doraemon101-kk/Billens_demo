from pathlib import Path
import shutil,tempfile,subprocess,json,urllib.request
from contextlib import contextmanager

base=Path(__file__).resolve().parent.parent
@contextmanager
def launch(exe):
    with subprocess.Popen([exe,'--test'],stdout=subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW) as child:
        try:
            url=child.stdout.readline().decode().strip()
            def read():
                req=urllib.request.Request(url+'data',headers={'X-Ledger':'1'})
                with urllib.request.urlopen(req,timeout=6) as resp:
                    return json.load(resp)
            def select(k):
                req=urllib.request.Request(url+'select/'+k,headers={'X-Ledger':'1'},method='POST')
                assert json.load(urllib.request.urlopen(req))['saved']
            read.select=select
            yield read
        finally:
            child.terminate()

def fixture(target, tb, oid):
    from zipfile import ZipFile
    cols=['订单号','订单提交时间' if tb else '订单时间','订单状态','商品名称','商品数量' if tb else '数量','实付金额','收货地址']
    data=[cols,[oid,'2025-08-01 12:00:00','交易成功' if tb else '已完成','商品甲','1','￥19.99','广东广州市测试区'],['','','','商品乙','2','','']]
    xml='<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
    for n,row in enumerate(data,1):
        xml+='<row r="%d">'%n
        for k,v in enumerate(row):
            xml+=f'<c r="{chr(65+k)}{n}" t="str"><v>{v}</v></c>'
        xml+='</row>'
    with ZipFile(target,'w') as z:
        z.writestr('xl/worksheets/sheet1.xml',xml+'</sheetData></worksheet>')

with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)/'数据'
    d.mkdir()
    exe=shutil.copy(base/'Billens.exe',tmp)
    def snapshot():
        return {f.name:(f.stat().st_mtime_ns,f.read_bytes()) for f in d.glob('*.xlsx')}
    with launch(exe) as read:
        fixture(d/'tb_2025.xlsx',True,'100')
        fixture(d/'jd_2025.xlsx',False,'100')
        fixture(d/'jd_2026.xlsx',False,'200')
        assert not read()['tb']['orders']
    original=snapshot()
    with launch(exe) as read:
        books=read()
        assert books['platform']=='tb'
        assert len(books['tb']['orders'])==1 and len(books['jd']['orders'])==2
        for k in ('tb','jd'):
            order=books[k]['orders'][0]
            assert len(order['items'])==2 and order['cents']==1999
            assert order['city']=='广东广州市'
        read.select('jd')
        assert original==snapshot()
        shutil.copyfile(d/'jd_2025.xlsx',d/'jd_2026.xlsx')
        assert len(read()['jd']['orders'])==2
    updated=snapshot()
    with launch(exe) as read:
        assert read()['platform']=='jd'
        assert len(read()['jd']['orders'])==1 and read()['jd']['duplicates']==1
        assert updated==snapshot()
    print('PASS read only, startup snapshot, overwrite on relaunch, deduplication, totals')
