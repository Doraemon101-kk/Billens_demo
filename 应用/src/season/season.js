/* Local calendar dates only. No network, clock, geolocation or storage. */
const BillensSeason = (() => {
  'use strict'
  const seasons = ['冬季', '春季', '夏季', '秋季']
  const provinces = '北京 天津 上海 重庆 河北 山西 辽宁 吉林 黑龙江 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 海南 四川 贵州 云南 陕西 甘肃 青海 台湾 内蒙古 广西 西藏 宁夏 新疆 香港 澳门'.split(' ')
  const cities = new Map()
  const norm = s => s.normalize('NFKC').trim().toLowerCase().replace(/[\s,，·/]+/gu,'').replace(/市$/u,'')
  const catalog = typeof module!=='undefined' && module.exports
    ? require('./cities.json') : BillensCityCatalog
  for (const [side,names] of Object.entries(catalog)) {
    for (const name of names) cities.set(norm(name),side)
  }
  function locate(city) {
    if (typeof city !== 'string') return null
    const s = norm(city).replace(/^中国/,'')
    if (cities.has(s)) return cities.get(s)
    if (provinces.some(p => s===p || s.startsWith(p+'省') || s.startsWith(p+'自治区') || s.startsWith(p+'市'))) return '北半球'
    if (/^(广东|广西壮族自治区|新疆维吾尔自治区|宁夏回族自治区|香港特别行政区|澳门特别行政区).*/u.test(s)) return '北半球'
    return cities.get(s.replace(/^(澳大利亚|澳洲|新西兰|南非|巴西|阿根廷|印尼|印度尼西亚|肯尼亚|秘鲁)/u,'')) || null
  }
  function resolve({date, city, latitude, hemisphere} = {}) {
    const m = typeof date==='string' && /^(\d{4})-(\d{2})-(\d{2})(?:[T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?)?$/.exec(date)
    const fail = reason => ({season:null,hemisphere:null,reason})
    if (!m || +m[1]<1000 || new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).toISOString().slice(0,10)!==date.slice(0,10)) return fail('日期无效')
    let side, source
    if (hemisphere!=null) {
      if (!['北半球','南半球'].includes(hemisphere)) return fail('半球参数无效')
      side=hemisphere; source='手动'
    } else if (latitude!=null) {
      if (!Number.isFinite(latitude)||Math.abs(latitude)>90) return fail('纬度无效')
      if (latitude===0) return fail('赤道')
      side=latitude>0?'北半球':'南半球'; source='纬度'
    } else {
      side=locate(city); source='城市'
      if (!side) return fail('半球未知')
    }
    const index=(Math.floor(+m[2]/3)+(side==='南半球'?2:0))%4
    return {season:seasons[index],hemisphere:side,source}
  }
  return Object.freeze({resolve,locate})
})()
if (typeof module!=='undefined' && module.exports) module.exports=BillensSeason
