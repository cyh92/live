/*
 * sxrtv.js  —  山西网络广播电视台（www.sxrtv.com/tv/index.shtml）酷9 播放脚本
 * 用法（列表里）：
 *   直播   js://sxrtv.js?id=山西卫视
 *   直播   js://PLTV/sxrtv.js?id=山西卫视          （带 PLTV 才能触发回看/时移）
 *   频道   js://sxrtv.js?id=q8RVWgs                （直接给源站频道ID）
 *   页面   js://sxrtv.js?id=https://www.sxrtv.com/tv/index.shtml   （强制 webview）
 * 可选参数：
 *   &rate=1000    指定码率档位（默认取源站 info.json 给出的第一档）
 *   &mode=webview 强制网页播放（会在画面上叠加台标角标）
 *   &ua=mobile|pc 网页模式下模拟手机/电脑浏览器
 *   &notag=1      关闭画面内台标（仅 webview 模式有效）
 *   &logo=山西卫视 自定义台标文字
 *   &tag=tl|tr|bl|br 台标位置
 * 说明：省台频道走源站 lsdream 动态密钥直链（密钥每天变化，脚本按日实时计算），
 *       地市频道走源站 huawei_live_secret 接口取直链；两者取不到时自动回落 webview。
 */

var SRV = 'https://livehhhttps.sxrtv.com';
var INFOPATH = '/lsdream/336E7E6818120C00FA7E8129A9999A10/info.json';
var CITYAPI = 'https://dyhhplus.sxrtv.com/tapi/custom/huawei_live_secret.jsp';
var PAGE = 'https://www.sxrtv.com/tv/index.shtml';
var REF = 'https://www.sxrtv.com/';
var UAPC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Safari/537.36';
var UAMB = 'Mozilla/5.0 (Linux; Android 10; HMA-AL00 Build/HUAWEIHMA-AL00; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/88.0.4324.93 Mobile Safari/537.36';

/* ---- 频道表：n=名称 c=源站频道ID(dream) e=EPG名 logo=台标 r=默认码率 i=地市接口itemId ---- */
var TV = [
  { n: '山西卫视',       c: 'q8RVWgs', e: 'SXTV1', logo: '山西卫视',   r: 1000 },
  { n: '黄河电视台',     c: 'lce1mC4', e: 'SXTV2', logo: '黄河电视台', r: 800 },
  { n: '山西经济与科技', c: '4j01KWX', e: 'SXTV3', logo: '山西经济科技', r: 800 },
  { n: '山西影视',       c: 'Md571Kv', e: 'SXTV4', logo: '山西影视',   r: 800 },
  { n: '山西社会与法治', c: 'p4y5do9', e: 'SXTV5', logo: '山西法治',   r: 500 },
  { n: '山西文体生活',   c: 'Y00Xezi', e: 'SXTV6', logo: '山西文体',   r: 800 },
  { n: '山西交通广播',   c: 'E0fzoNN', e: 'SXTV6', logo: '山西交通',   r: 400 }
];
var RADIO = [
  { n: '山西综合广播AM', c: 'LZirMiy', r: 400 },
  { n: '山西综合广播FM', c: 'dz8rXij', r: 400 },
  { n: '山西经济广播',   c: 'ShhImpz', r: 400 },
  { n: '山西文艺广播',   c: 'fSd88q5', r: 400 },
  { n: '山西健康之声',   c: 'ZXd18m6', r: 400 },
  { n: '山西农村广播',   c: 'b76X89S', r: 64 },
  { n: '山西音乐广播',   c: 'B69dQ5S', r: 300 },
  { n: '山西故事广播',   c: '2qcOq3f', r: 400 }
];
var CITY = [
  { n: '太原-1',       i: '11', logo: '太原', c: 'taiyuan' },
  { n: '朔州-1',       i: '6',  logo: '朔州', c: 'shuozhou' },
  { n: '忻州综合',     i: '3',  logo: '忻州', c: 'xinzhou' },
  { n: '阳泉新闻综合', i: '9',  logo: '阳泉', c: 'yangquan' },
  { n: '吕梁-1',       i: '1',  logo: '吕梁', c: 'lvliang' },
  { n: '晋中综合',     i: '5',  logo: '晋中', c: 'jinzhong' },
  { n: '长治-1',       i: '8',  logo: '长治', c: 'changzhi' },
  { n: '晋城新闻综合', i: '7',  logo: '晋城', c: 'jincheng' },
  { n: '临汾-1',       i: '2',  logo: '临汾', c: 'linfen' },
  { n: '运城-1',       i: '4',  logo: '运城', c: 'yuncheng' }
];

/* ---------- 小工具 ---------- */
/* 统一出口：&p= 解码下标，&sc= 画面比例下标，不填则由 App 全局设置决定 */
function out(u, headers, extra) {
  var o = { url: u, headers: headers };
  var pm = String(extra || '').match(/[?&]p=(\d+)/i), sm = String(extra || '').match(/[?&]sc=(\d+)/i);
  if (pm) o.player = Number(pm[1]);
  if (sm) o.scale = Number(sm[1]);
  return o;
}

function norm(s) {
  return String(s || '').toLowerCase().replace(/[\s\-_·、,，.]/g, '');
}
function findCh(kw) {
  if (!kw) return null;
  var q = norm(kw), i;
  var all = TV.concat(RADIO).concat(CITY);
  for (i = 0; i < all.length; i++) {
    var o = all[i];
    if (norm(o.n) === q) return o;
    if (o.c && norm(o.c) === q) return o;
    if (o.i && String(o.i) === String(kw)) return o;
    if (o.e && norm(o.e) === q) return o;
  }
  for (i = 0; i < all.length; i++) {
    if (norm(all[i].n).indexOf(q) >= 0 && q.length >= 2) return all[i];
  }
  return null;
}

/* 源站 tidePlayer 的每日目录密钥算法（oldkey=false 分支） */
function rev(s) { var o = ''; for (var i = s.length - 1; i >= 0; i--) o += s.charAt(i); return o; }
function dayKey(cid) {
  var d = new Date();
  var a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  var i, ch, dd = 0, g = 0, b = -1;
  for (i = 0; i < cid.length; i++) { ch = cid.charCodeAt(i); dd += ch; if (b !== -1) g += b - ch; b = ch; }
  dd += g;
  var l = dd.toString(36);
  var p = a.toString(36), s = 0;
  for (i = 0; i < p.length; i++) s += p.charCodeAt(i);
  p = p.substr(5) + p.substr(0, 5);
  var c = Math.abs(s - dd);
  p = rev(l) + p;
  var u = p.substr(0, 4), h = p.substr(4), v = [], f = new Date(a).getDay() % 2, w, m;
  for (i = 0; i < cid.length; i++) {
    if (i % 2 === f) { v.push(p.charAt(i % p.length)); }
    else {
      w = cid.charAt(i - 1);
      if (!w) v.push(u.charAt(i));
      else { m = u.indexOf(w); v.push(m === -1 ? w : h.charAt(m)); }
    }
  }
  return (rev(c.toString(36)) + v.join('')).substr(0, cid.length);
}

function infoData() {
  var ck = 'sxrtv.info';
  var cache = ku9.getCache(ck);
  if (cache) { try { return JSON.parse(cache); } catch (e) {} }
  var e = Date.now();
  var tk = ku9.md5(String(e) + INFOPATH + 'Dream');
  var body = ku9.get(SRV + INFOPATH + '?t=' + e.toString(16) + '&token=' + tk,
    { 'User-Agent': UAPC, 'Referer': REF });
  if (!body) return null;
  try { var j = JSON.parse(body); ku9.setCache(ck, body, 60000); return j; } catch (e2) { return null; }
}

/* playseek -> [startMs, endMs]；兼容 13位 / 10位 / yyyyMMddHHmmss */
function toMs(v) {
  v = String(v).trim();
  if (/^\d{13}$/.test(v)) return Number(v);
  if (/^\d{10}$/.test(v)) return Number(v) * 1000;
  if (/^\d{14}$/.test(v)) {
    try { return Number(ku9.toTimestamp(v, 'yyyyMMddHHmmss', 'Asia/Shanghai')); } catch (e) { return 0; }
  }
  return 0;
}
function seekRange(url) {
  var ps = ku9.getQuery(url, 'playseek') || '';
  if (!ps) return null;
  var arr = ps.split('-');
  if (arr.length !== 2) return null;
  var a = toMs(arr[0]), b = toMs(arr[1]);
  if (!a || !b) return null;
  return [a, b];
}

/* ---------- 主流程 ---------- */
function main(item) {
  var url = item.url || '';
  var id = item.id || ku9.getQuery(url, 'id') || '';
  if (!id && /^https?:\/\//i.test(url)) id = url;
  var headers = { 'User-Agent': UAPC, 'Referer': REF };
  var seek = seekRange(url);
  var wantWeb = /[?&]mode=webview/i.test(url);

  /* 强制网页播放（可叠加画面内台标） */
  if (wantWeb) {
    var cw = findCh(id);
    return webview(/^https?:\/\//i.test(id || '') ? id : PAGE, url, (cw && cw.logo) || (cw && cw.n) || id);
  }

  /* 直接给整页地址 -> webview */
  if (id && /^https?:\/\//i.test(id) && id.indexOf(SRV) < 0) return webview(id, url);

  var ch = findCh(id) || (id && /^[A-Za-z0-9]{6,10}$/.test(id) ? { n: id, c: id, r: 0 } : null);
  if (!ch) return webview(PAGE, url);

  /* 地市频道：接口取直链 */
  if (ch.i) {
    try {
      var body = ku9.get(CITYAPI + '?itemId=' + ch.i, headers);
      var j = JSON.parse(body.replace(/^[\s\S]*?(?=\{)/, ''));
      if (j && j.code == 200 && j.data && j.data.address) {
        if (seek) console.log('地市频道不支持回看，已按直播播放');
        return out(j.data.address, headers, url);
      }
    } catch (e) { console.log('city api fail: ' + e); }
    return webview(PAGE, url, ch.n);
  }

  /* 省台/广播：lsdream 动态密钥 */
  var info = infoData();
  var rate = (ku9.getQuery(url, 'rate') || '').replace(/\D/g, '');
  var rates = [];
  if (info && info.channels) {
    for (var i = 0; i < info.channels.length; i++) {
      if (info.channels[i].i === ch.c) {
        var rr = info.channels[i].r || [];
        for (var k = 0; k < rr.length; k++) rates.push(rr[k].n);
        if (!ch.server) ch.server = info.channels[i].s || info.channels[i].l || SRV;
        break;
      }
    }
  }
  if (rate) rates = [Number(rate)].concat(rates);
  if (ch.r) rates.push(ch.r);
  if (!rates.length) rates = [1000, 800, 600, 500, 400, 64];
  var base = ch.server || SRV;
  var key = dayKey(ch.c);

  if (seek) {
    var back = base + '/lsdream/' + key + '/' + seek[0] + ',' + seek[1] + '.m3u8';
    try {
      var bt = ku9.get(back, headers);
      if (bt && (bt.indexOf('#EXT') >= 0)) return out(back, headers, url);
    } catch (e2) {}
    console.log('back seek fail, fallback live');
  }

  for (var x = 0; x < rates.length; x++) {
    var u = base + '/lsdream/' + ch.c + '/' + rates[x] + '/' + key + '.m3u8';
    try {
      var t = ku9.get(u, headers);
      if (t && t.indexOf('#EXT') >= 0) return out(u, headers, url);
    } catch (e3) {}
  }
  return webview(PAGE, url, ch.logo || ch.n);
}

/* ---------- webview 兜底（提流 + 全屏 + 台标，逻辑同 web.js）---------- */
function webview(page, url, name) {
  var mUA = /[?&]ua=mobile/i.test(url);
  var headers = { 'User-Agent': mUA ? UAMB : UAPC };
  var logoName = name || '';
  var lm = url.match(/[?&](?:logo|name)=([^&]+)/i);
  if (lm) { try { logoName = decodeURIComponent(lm[1]); } catch (e) {} }
  if (!logoName) {
    try { logoName = decodeURIComponent(ku9.getQuery(url, 'id') || ''); } catch (e2) { logoName = ''; }
  }
  var pos = 'tl';
  var pm = url.match(/[?&]tag=(topleft|topright|bottomleft|bottomright|tl|tr|bl|br)/i);
  if (pm) {
    var v = pm[1].toLowerCase();
    var mp = { topleft: 'tl', topright: 'tr', bottomleft: 'bl', bottomright: 'br' };
    pos = mp[v] || v;
  }
  var tagOn = !/[?&]notag=1/i.test(url);
  var CFG = JSON.stringify({ on: tagOn, name: logoName, pos: pos, ch: name || '' });

  var jscode = `(function(){
    var CFG=${CFG}, t0=Date.now(), done=false;
    function W(){return window.innerWidth||document.documentElement.clientWidth||1920}
    function H(){return window.innerHeight||document.documentElement.clientHeight||1080}
    function vids(){var L=[];try{var v=document.querySelectorAll('video');for(var i=0;i<v.length;i++)L.push(v[i])}catch(e){}
      var f=document.querySelectorAll('iframe');for(var j=0;j<f.length;j++){try{var d=f[j].contentDocument;if(d){var fv=d.querySelectorAll('video');for(var k=0;k<fv.length;k++)L.push(fv[k])}}catch(e){}}return L}
    function pick(){var L=vids(),b=null,s=-1;for(var i=0;i<L.length;i++){var v=L[i],x=0;
      if(v.readyState>0)x+=10; if(v.videoWidth>0)x+=20; if(v.currentSrc||v.src)x+=5; if(!v.paused)x+=30;
      if(x>s){s=x;b=v}} return b}
    function mount(v){var h=document.getElementById('ku9-vh');
      if(!h){h=document.createElement('div');h.id='ku9-vh';h.style.cssText='position:fixed;left:0;top:0;width:'+W()+'px;height:'+H()+'px;z-index:2147483647;background:#000;overflow:hidden';document.body.appendChild(h)}
      if(v.parentElement!==h)h.appendChild(v);
      v.style.width='100%';v.style.height='100%';v.style.objectFit='contain';v.style.background='#000';
      v.removeAttribute('playsinline');v.setAttribute('autoplay','autoplay')}
    function play(v){try{var p=v.play();if(p&&p.catch)p.catch(function(){v.muted=true;var q=v.play();if(q&&q.catch)q.catch(function(){})})}catch(e){}
      v.addEventListener('playing',function(){if(v.muted){v.muted=false;v.volume=1}})}
    /* 自动点频道/播放按钮 */
    var clicked=false;
    function auto(){
      if(!clicked){clicked=true;
        try{var li=document.querySelectorAll('#channelstab .channel-item');
          for(var i=0;i<li.length;i++){if((CFG.ch||'').indexOf(li[i].innerText.trim())>=0||li[i].innerText.trim().indexOf(CFG.ch||'###')>=0){li[i].click();break}}}catch(e){}
        try{document.querySelectorAll('video').forEach(function(v){if(v.paused)v.play()})}catch(e){}}
      var v=document.querySelector('video');
      if(v&&v.paused&&v.readyState>0){try{v.play()}catch(e){}}}
    /* 台标 */
    function tag(v){var h=document.getElementById('ku9-vh');if(!h)return;
      var old=document.getElementById('ku9-tag');
      if(!CFG.on){if(old)old.remove();return}
      var txt=CFG.name;
      if(!txt){try{var m=(document.title+' '+location.href).match(/([\\u4e00-\\u9fa5]{2,6}(卫视|电视台|影视|频道|综合|生活|法治))/);txt=m?m[1]:''}catch(e){txt=''}}
      if(!txt){if(old)old.remove();return}
      var r=v.getBoundingClientRect(),vw=r.width||W(),vh=r.height||H(),l0=r.left,t0p=r.top;
      if(v.videoWidth&&v.videoHeight){var br=vw/vh,vr=v.videoWidth/v.videoHeight,ox,oy;
        if(vr>br){vh=vw/vr;oy=(r.height-vh)/2}else{vw=vh*vr;ox=(r.width-vw)/2;l0+=ox||0}t0p+=(r.height-(r.height))}
      var f=Math.max(14,Math.round(vh*0.05)),tg=document.getElementById('ku9-tag');
      if(!tg){tg=document.createElement('div');tg.id='ku9-tag';h.appendChild(tg)}
      tg.textContent=txt;
      tg.style.cssText='position:absolute;z-index:2147483646;color:#fff;font-weight:700;font-size:'+f+
        'px;pointer-events:none;text-shadow:0 1px 4px rgba(0,0,0,.7);padding:'+(f*0.35)+'px '+(f*0.6)+
        'px;background:rgba(0,0,0,.22);border-radius:8px;font-family:"Microsoft YaHei",sans-serif';
      var ins=Math.max(10,Math.round(vh*0.03));
      if(CFG.pos==='tr'){tg.style.right=(W()-(l0+vw)+ins)+'px';tg.style.top=(t0p+ins)+'px';tg.style.left='auto'}
      else if(CFG.pos==='bl'){tg.style.left=(l0+ins)+'px';tg.style.bottom=(H()-(t0p+vh)+ins)+'px';tg.style.top='auto'}
      else if(CFG.pos==='br'){tg.style.right=(W()-(l0+vw)+ins)+'px';tg.style.bottom=(H()-(t0p+vh)+ins)+'px';tg.style.top='auto'}
      else{tg.style.left=(l0+ins)+'px';tg.style.top=(t0p+ins)+'px';tg.style.right='auto';tg.style.bottom='auto'}}
    var it=setInterval(function(){auto();var v=pick();
      if(v&&v.readyState>0){if(!done){done=true;mount(v);play(v);document.body.style.visibility='visible'}else play(v);
        try{tag(v)}catch(e){}}
      if(Date.now()-t0>30000){document.body.style.visibility='visible';clearInterval(it)}},200);
    document.documentElement.style.background='#000';
    if(document.body){document.body.style.visibility='hidden';document.body.style.margin='0'}
    else document.addEventListener('DOMContentLoaded',function(){document.body.style.visibility='hidden'});
  })()`;

  return { webview: page, headers: headers, jscode: jscode };
}
