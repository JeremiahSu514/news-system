// 新聞媒體資料庫
// 每列：名稱 | 國家代碼 | 類型 | 語言 | 網域 | 備註 | 代表獎項
// 類型：C=商業媒體　S=國營／國家資助　P=公共媒體　I=獨立／非營利
// 分類是概略判斷，所有權與獎項引用前請以媒體官網與頒獎單位公告為準。
// 要新增媒體，照同樣格式加一行即可。

window.COUNTRIES = {
  TW:['台灣','東亞'], CN:['中國','東亞'], HK:['香港','東亞'], JP:['日本','東亞'], KR:['南韓','東亞'], KP:['北韓','東亞'], MN:['蒙古','東亞'],
  SG:['新加坡','東南亞'], MY:['馬來西亞','東南亞'], ID:['印尼','東南亞'], PH:['菲律賓','東南亞'], TH:['泰國','東南亞'], VN:['越南','東南亞'], MM:['緬甸','東南亞'], KH:['柬埔寨','東南亞'], LA:['寮國','東南亞'],
  IN:['印度','南亞'], PK:['巴基斯坦','南亞'], BD:['孟加拉','南亞'], LK:['斯里蘭卡','南亞'], NP:['尼泊爾','南亞'], AF:['阿富汗','南亞'],
  KZ:['哈薩克','中亞'], UZ:['烏茲別克','中亞'], KG:['吉爾吉斯','中亞'], TJ:['塔吉克','中亞'],
  QA:['卡達','中東'], SA:['沙烏地阿拉伯','中東'], AE:['阿聯','中東'], IR:['伊朗','中東'], IQ:['伊拉克','中東'], IL:['以色列','中東'], PS:['巴勒斯坦','中東'], JO:['約旦','中東'], LB:['黎巴嫩','中東'], SY:['敘利亞','中東'], TR:['土耳其','中東'], YE:['葉門','中東'], KW:['科威特','中東'], OM:['阿曼','中東'],
  EG:['埃及','非洲'], MA:['摩洛哥','非洲'], DZ:['阿爾及利亞','非洲'], TN:['突尼西亞','非洲'], SD:['蘇丹','非洲'], ET:['衣索比亞','非洲'], KE:['肯亞','非洲'], TZ:['坦尚尼亞','非洲'], UG:['烏干達','非洲'], RW:['盧安達','非洲'], NG:['奈及利亞','非洲'], GH:['迦納','非洲'], SN:['塞內加爾','非洲'], CI:['象牙海岸','非洲'], CM:['喀麥隆','非洲'], CD:['剛果民主共和國','非洲'], ZA:['南非','非洲'], ZW:['辛巴威','非洲'], ZM:['尚比亞','非洲'], MW:['馬拉威','非洲'], MZ:['莫三比克','非洲'], AO:['安哥拉','非洲'], NA:['納米比亞','非洲'], BW:['波札那','非洲'], SO:['索馬利亞','非洲'], BF:['布吉納法索','非洲'],
  GB:['英國','西歐'], IE:['愛爾蘭','西歐'], FR:['法國','西歐'], DE:['德國','西歐'], NL:['荷蘭','西歐'], BE:['比利時','西歐'], CH:['瑞士','西歐'], AT:['奧地利','西歐'], LU:['盧森堡','西歐'],
  IT:['義大利','南歐'], ES:['西班牙','南歐'], PT:['葡萄牙','南歐'], GR:['希臘','南歐'], MT:['馬爾他','南歐'], CY:['賽普勒斯','南歐'], VA:['教廷','南歐'],
  SE:['瑞典','北歐'], NO:['挪威','北歐'], DK:['丹麥','北歐'], FI:['芬蘭','北歐'], IS:['冰島','北歐'],
  RU:['俄羅斯','東歐'], UA:['烏克蘭','東歐'], BY:['白俄羅斯','東歐'], PL:['波蘭','東歐'], CZ:['捷克','東歐'], SK:['斯洛伐克','東歐'], HU:['匈牙利','東歐'], RO:['羅馬尼亞','東歐'], BG:['保加利亞','東歐'], RS:['塞爾維亞','東歐'], HR:['克羅埃西亞','東歐'], BA:['波士尼亞','東歐'], XK:['科索沃','東歐'], AL:['阿爾巴尼亞','東歐'], MD:['摩爾多瓦','東歐'], LT:['立陶宛','東歐'], LV:['拉脫維亞','東歐'], EE:['愛沙尼亞','東歐'], GE:['喬治亞','東歐'], AM:['亞美尼亞','東歐'], AZ:['亞塞拜然','東歐'],
  US:['美國','北美'], CA:['加拿大','北美'],
  MX:['墨西哥','拉丁美洲'], GT:['瓜地馬拉','拉丁美洲'], SV:['薩爾瓦多','拉丁美洲'], HN:['宏都拉斯','拉丁美洲'], NI:['尼加拉瓜','拉丁美洲'], CR:['哥斯大黎加','拉丁美洲'], PA:['巴拿馬','拉丁美洲'], CU:['古巴','拉丁美洲'], HT:['海地','拉丁美洲'], DO:['多明尼加','拉丁美洲'], JM:['牙買加','拉丁美洲'], TT:['千里達','拉丁美洲'], CO:['哥倫比亞','拉丁美洲'], VE:['委內瑞拉','拉丁美洲'], EC:['厄瓜多','拉丁美洲'], PE:['秘魯','拉丁美洲'], BO:['玻利維亞','拉丁美洲'], BR:['巴西','拉丁美洲'], PY:['巴拉圭','拉丁美洲'], UY:['烏拉圭','拉丁美洲'], AR:['阿根廷','拉丁美洲'], CL:['智利','拉丁美洲'],
  AU:['澳洲','大洋洲'], NZ:['紐西蘭','大洋洲'], FJ:['斐濟','大洋洲'], PG:['巴布亞紐幾內亞','大洋洲'], WS:['薩摩亞','大洋洲'], SB:['索羅門群島','大洋洲'], VU:['萬那杜','大洋洲'],
  XX:['跨國','跨國']
};

window.MEDIA_RAW = `
中央通訊社 CNA|TW|P|中/英/日|cna.com.tw|國家通訊社，財團法人|
公共電視 PTS|TW|P|中/台|pts.org.tw|公共廣播電視集團|
中央廣播電臺 Rti|TW|P|多語|rti.org.tw|國際廣播|
聯合新聞網 UDN|TW|C|中|udn.com|聯合報系|
自由時報 LTN|TW|C|中|ltn.com.tw|自由時報集團|
中時新聞網|TW|C|中|chinatimes.com|旺旺中時集團|
TVBS 新聞|TW|C|中|news.tvbs.com.tw|商業電視台|
三立新聞 SETN|TW|C|中|setn.com|商業電視台|
民視新聞 FTV|TW|C|中/台|ftvnews.com.tw|商業電視台|
東森新聞 EBC|TW|C|中|news.ebc.net.tw|商業電視台|
ETtoday 新聞雲|TW|C|中|ettoday.net|網路媒體|
天下雜誌|TW|C|中|cw.com.tw|財經雜誌|
鏡週刊|TW|C|中|mirrormedia.mg|週刊|
風傳媒|TW|C|中|storm.mg|網路媒體|
Taipei Times|TW|C|英|taipeitimes.com|自由時報集團英文報|
報導者 The Reporter|TW|I|中/英|twreporter.org|非營利深度報導|亞洲出版協會 SOPA 卓越新聞獎
公視台語台|TW|P|台|taigi.pts.org.tw|公共媒體台語頻道|
新華社 Xinhua|CN|S|中/多語|news.cn|官方通訊社|
人民日報 People's Daily|CN|S|中/多語|people.com.cn|中共中央機關報|
中國中央電視台 CCTV|CN|S|中|cctv.com|國家電視台|
CGTN|CN|S|英/多語|cgtn.com|官方國際頻道|
環球時報 Global Times|CN|S|中/英|globaltimes.cn|人民日報社旗下|
中國日報 China Daily|CN|S|英|chinadaily.com.cn|官方英文報|
澎湃新聞 The Paper|CN|S|中|thepaper.cn|上海國資媒體|
財新 Caixin|CN|C|中/英|caixin.com|財經調查報導|
南華早報 SCMP|HK|C|英|scmp.com|阿里巴巴持有|
明報|HK|C|中|mingpao.com|商業報紙|
香港電台 RTHK|HK|S|中/英|rthk.hk|政府部門公營廣播|
香港自由新聞 HKFP|HK|I|英|hongkongfp.com|獨立非營利|
NHK|JP|P|日/多語|nhk.or.jp|公共廣播|
共同通信社 Kyodo|JP|C|日/英|kyodonews.jp|非營利合作社通訊社|
朝日新聞 Asahi|JP|C|日/英|asahi.com|全國性大報|
讀賣新聞 Yomiuri|JP|C|日/英|yomiuri.co.jp|全國性大報|
每日新聞 Mainichi|JP|C|日/英|mainichi.jp|全國性大報|
日本經濟新聞 Nikkei|JP|C|日/英|nikkei.com|財經大報|
Japan Times|JP|C|英|japantimes.co.jp|英文報|
Tansa|JP|I|日/英|tansajp.org|非營利調查報導|
韓聯社 Yonhap|KR|S|韓/多語|yna.co.kr|政府支持的通訊社|
KBS|KR|P|韓/多語|kbs.co.kr|公共廣播|
朝鮮日報 Chosun|KR|C|韓/英|chosun.com|保守派大報|
中央日報 JoongAng|KR|C|韓/英|joongang.co.kr|商業大報|
韓民族日報 Hankyoreh|KR|C|韓/英|hani.co.kr|進步派報紙|
打破新聞 Newstapa|KR|I|韓|newstapa.org|非營利調查報導|
朝中社 KCNA|KP|S|韓/英|kcna.kp|官方通訊社（部分地區無法連線）|
Montsame|MN|S|蒙/英|montsame.mn|國家通訊社|
海峽時報 The Straits Times|SG|C|英|straitstimes.com|SPH Media|
CNA 亞洲新聞台|SG|S|英|channelnewsasia.com|新傳媒（國資）|
聯合早報|SG|C|中|zaobao.com.sg|SPH Media|
馬新社 Bernama|MY|S|馬/英|bernama.com|國家通訊社|
The Star|MY|C|英|thestar.com.my|商業大報|
星洲日報|MY|C|中|sinchew.com.my|華文大報|
當今大馬 Malaysiakini|MY|I|馬/英/中|malaysiakini.com|獨立網媒|CPJ 國際新聞自由獎（總編輯 Steven Gan，2000）
Antara|ID|S|印尼/英|antaranews.com|國家通訊社|
Kompas|ID|C|印尼|kompas.com|商業大報|
The Jakarta Post|ID|C|英|thejakartapost.com|英文報|
Tempo|ID|C|印尼/英|tempo.co|調查報導週刊|
Philippine News Agency|PH|S|英|pna.gov.ph|政府通訊社|
Philippine Daily Inquirer|PH|C|英|inquirer.net|商業大報|
ABS-CBN News|PH|C|菲/英|abs-cbn.com|商業媒體|
Rappler|PH|I|英|rappler.com|獨立網媒|諾貝爾和平獎（創辦人 Maria Ressa，2021）
PCIJ 菲律賓調查新聞中心|PH|I|英|pcij.org|非營利調查報導|
Bangkok Post|TH|C|英|bangkokpost.com|英文報|
Thai PBS|TH|P|泰/英|thaipbs.or.th|公共廣播|
Prachatai|TH|I|泰/英|prachatai.com|獨立非營利|
越南通訊社 VNA|VN|S|越/多語|vnanet.vn|官方通訊社|
VnExpress|VN|C|越/英|vnexpress.net|網路媒體|
The Irrawaddy|MM|I|緬/英|irrawaddy.com|流亡獨立媒體|
Mizzima|MM|I|緬/英|mizzima.com|獨立媒體|
Myanmar Now|MM|I|緬/英|myanmar-now.org|獨立媒體|
CamboJA News|KH|I|高棉/英|cambojanews.com|獨立非營利|
寮國通訊社 KPL|LA|S|寮/英|kpl.gov.la|官方通訊社|
Press Trust of India|IN|C|英|ptinews.com|合作社通訊社|
Doordarshan News|IN|S|印地/英|ddnews.gov.in|國家電視|
The Times of India|IN|C|英|timesofindia.indiatimes.com|商業大報|
The Hindu|IN|C|英|thehindu.com|商業大報|
The Indian Express|IN|C|英|indianexpress.com|商業大報|
NDTV|IN|C|英/印地|ndtv.com|Adani 集團持有|
The Wire|IN|I|英/多語|thewire.in|非營利獨立|
Scroll.in|IN|I|英|scroll.in|獨立網媒|
Newslaundry|IN|I|英/印地|newslaundry.com|訂閱制媒體評論|
Associated Press of Pakistan|PK|S|英/烏爾都|app.com.pk|國家通訊社|
Dawn|PK|C|英|dawn.com|商業大報|
Geo News|PK|C|烏爾都/英|geo.tv|商業電視|
BSS 孟加拉通訊社|BD|S|孟/英|bssnews.net|國家通訊社|
The Daily Star|BD|C|英|thedailystar.net|英文大報|
Prothom Alo|BD|C|孟/英|prothomalo.com|商業大報|
Daily Mirror|LK|C|英|dailymirror.lk|商業報紙|
The Kathmandu Post|NP|C|英|kathmandupost.com|商業大報|
TOLOnews|AF|C|達利/普什圖/英|tolonews.com|商業新聞台（受塔利班管制）|
Hasht-e Subh 8am|AF|I|達利/英|8am.media|獨立媒體|
Kazinform|KZ|S|哈/俄/英|inform.kz|國家通訊社|
Vlast|KZ|I|俄|vlast.kz|獨立網媒|
UzA 烏茲別克通訊社|UZ|S|烏茲別克/英|uza.uz|國家通訊社|
Kloop|KG|I|俄/吉爾吉斯|kloop.kg|獨立調查媒體|
Asia-Plus|TJ|C|俄/塔吉克|asiaplustj.info|民營媒體|
半島電視台 Al Jazeera|QA|S|阿/英|aljazeera.com|卡達政府資助|
Saudi Press Agency|SA|S|阿/英|spa.gov.sa|官方通訊社|
Al Arabiya|SA|S|阿/英|alarabiya.net|沙烏地資本|
Arab News|SA|C|英|arabnews.com|SRMG 集團|
WAM 阿聯通訊社|AE|S|阿/英|wam.ae|官方通訊社|
The National|AE|S|英|thenationalnews.com|阿布達比資本|
IRNA|IR|S|波斯/多語|irna.ir|官方通訊社|
Press TV|IR|S|英|presstv.ir|國營英語台|
Iran International|XX|C|波斯/英|iranintl.com|總部在倫敦的波斯語媒體|
IranWire|XX|I|波斯/英|iranwire.com|流亡記者媒體|
Iraqi News Agency|IQ|S|阿/英|ina.iq|國家通訊社|
Rudaw|IQ|C|庫德/阿/英|rudaw.net|庫德族媒體|
Haaretz|IL|C|希伯來/英|haaretz.com|自由派大報|
The Times of Israel|IL|C|英|timesofisrael.com|網路媒體|
The Jerusalem Post|IL|C|英|jpost.com|商業報紙|
Kan 公共廣播|IL|P|希伯來/阿|kan.org.il|公共廣播|
+972 Magazine|IL|I|英|972mag.com|獨立非營利|
WAFA 巴勒斯坦通訊社|PS|S|阿/英|wafa.ps|官方通訊社|
Ma'an News Agency|PS|I|阿|maannews.net|獨立通訊社|
Petra 約旦通訊社|JO|S|阿/英|petra.gov.jo|官方通訊社|
7iber|JO|I|阿|7iber.com|獨立網媒|
L'Orient-Le Jour|LB|C|法/英|lorientlejour.com|法語大報|
Daraj|LB|I|阿/英|daraj.media|獨立調查媒體|
SANA 敘利亞通訊社|SY|S|阿/英|sana.sy|官方通訊社（政權更迭後改組）|
Enab Baladi|SY|I|阿/英|enabbaladi.net|獨立媒體|
Anadolu 安納杜魯通訊社|TR|S|土/多語|aa.com.tr|國營通訊社|
TRT World|TR|S|英|trtworld.com|國營廣播|
Hürriyet|TR|C|土|hurriyet.com.tr|商業大報|
BirGün|TR|I|土|birgun.net|獨立左派報紙|
Bianet|TR|I|土/英/庫德|bianet.org|獨立新聞網|
Saba 葉門通訊社|YE|S|阿|sabanew.net|國際承認政府的官方通訊社|
KUNA 科威特通訊社|KW|S|阿/英|kuna.net.kw|官方通訊社|
Oman News Agency|OM|S|阿/英|omannews.gov.om|官方通訊社|
MENA 中東通訊社|EG|S|阿|mena.org.eg|國家通訊社|
Al-Ahram|EG|S|阿/英|ahram.org.eg|國營報業|
Mada Masr|EG|I|阿/英|madamasr.com|獨立網媒|Knight 國際新聞獎（總編輯 Lina Attalah，2020）
MAP 摩洛哥通訊社|MA|S|阿/法/英|mapnews.ma|官方通訊社|
Le Desk|MA|I|法|ledesk.ma|獨立網媒|
APS 阿爾及利亞通訊社|DZ|S|阿/法|aps.dz|官方通訊社|
Inkyfada|TN|I|阿/法/英|inkyfada.com|獨立調查媒體|
Nawaat|TN|I|阿/法/英|nawaat.org|獨立媒體|
SUNA 蘇丹通訊社|SD|S|阿/英|suna-sd.net|官方通訊社|
Radio Dabanga|SD|I|阿/英|dabangasudan.org|流亡獨立廣播|
Ethiopian News Agency|ET|S|安哈拉/英|ena.et|國家通訊社|
Addis Standard|ET|I|英|addisstandard.com|獨立媒體|
Daily Nation|KE|C|英|nation.africa|Nation Media Group|
The Standard|KE|C|英|standardmedia.co.ke|商業媒體|
The Elephant|KE|I|英|theelephant.info|獨立評論平台|
The Citizen|TZ|C|英|thecitizen.co.tz|Nation Media Group|
Daily Monitor|UG|C|英|monitor.co.ug|Nation Media Group|
The New Times|RW|C|英|newtimes.co.rw|親政府報紙|
News Agency of Nigeria|NG|S|英|nannews.ng|國家通訊社|
The Punch|NG|C|英|punchng.com|商業大報|
Premium Times|NG|I|英|premiumtimesng.com|獨立調查媒體|參與巴拿馬文件跨國報導（該系列獲 2017 普立茲獎）
HumAngle|NG|I|英|humanglemedia.com|衝突與人道調查|
Ghana News Agency|GH|S|英|gna.org.gh|國家通訊社|
The Fourth Estate|GH|I|英|thefourthestategh.com|非營利調查|
APS 塞內加爾通訊社|SN|S|法|aps.sn|國家通訊社|
Fraternité Matin|CI|S|法|fratmat.info|官方報紙|
CRTV|CM|S|法/英|crtv.cm|國營廣播|
Actualité.cd|CD|I|法|actualite.cd|獨立網媒|
News24|ZA|C|英|news24.com|Media24|
SABC News|ZA|P|英/多語|sabcnews.com|公共廣播|
Mail & Guardian|ZA|C|英|mg.co.za|商業週報|
Daily Maverick|ZA|I|英|dailymaverick.co.za|獨立媒體|全球調查報導閃耀之光獎（GuptaLeaks，2019）
amaBhungane|ZA|I|英|amabhungane.org|非營利調查|全球調查報導閃耀之光獎（GuptaLeaks，2019）
The Herald|ZW|S|英|herald.co.zw|國營報紙|
NewZimbabwe|ZW|C|英|newzimbabwe.com|網路媒體|
News Diggers|ZM|I|英|diggers.news|獨立報紙|
Nyasa Times|MW|C|英|nyasatimes.com|網路媒體|
Carta de Moçambique|MZ|I|葡|cartamz.com|獨立媒體|
ANGOP|AO|S|葡|angop.ao|國家通訊社|
The Namibian|NA|I|英|namibian.com.na|獨立報紙|
Mmegi|BW|C|英|mmegi.bw|民營報紙|
Garowe Online|SO|C|英/索馬利|garoweonline.com|民營媒體|
AIB 布吉納通訊社|BF|S|法|aib.media|官方通訊社|
BBC News|GB|P|多語|bbc.com|公共廣播|
路透社 Reuters|GB|C|多語|reuters.com|Thomson Reuters|
The Guardian|GB|I|英|theguardian.com|信託持有|普立茲公共服務獎（2014）
The Times|GB|C|英|thetimes.com|News UK|
Financial Times|GB|C|英|ft.com|日經集團持有|
The Economist|GB|C|英|economist.com|週刊|
The Daily Telegraph|GB|C|英|telegraph.co.uk|保守派大報|
Sky News|GB|C|英|news.sky.com|商業新聞台|
openDemocracy|GB|I|英|opendemocracy.net|非營利|
Bellingcat|NL|I|英/多語|bellingcat.com|開源情報調查|歐洲新聞獎
RTÉ|IE|P|英/愛爾蘭|rte.ie|公共廣播|
The Irish Times|IE|C|英|irishtimes.com|信託持有|
法新社 AFP|FR|P|多語|afp.com|具公共任務的通訊社|
France 24|FR|P|法/英/阿/西|france24.com|公共國際頻道|
RFI|FR|P|多語|rfi.fr|公共國際廣播|
Le Monde|FR|C|法/英|lemonde.fr|大報|
Le Figaro|FR|C|法|lefigaro.fr|保守派大報|
Libération|FR|C|法|liberation.fr|左派報紙|
Mediapart|FR|I|法/英|mediapart.fr|訂閱制獨立調查|
Forbidden Stories|FR|I|法/英|forbiddenstories.org|接力遇害記者的調查|歐洲新聞獎
德國之聲 DW|DE|P|多語|dw.com|公共國際廣播|
ARD Tagesschau|DE|P|德|tagesschau.de|公共廣播|
ZDF|DE|P|德|zdf.de|公共電視|
dpa|DE|C|德/多語|dpa.com|媒體共有通訊社|
Der Spiegel|DE|C|德/英|spiegel.de|週刊|
Süddeutsche Zeitung|DE|C|德|sueddeutsche.de|大報|
Frankfurter Allgemeine FAZ|DE|C|德|faz.net|大報|
CORRECTIV|DE|I|德/英|correctiv.org|非營利調查與查核|
NOS|NL|P|荷|nos.nl|公共廣播|
NRC|NL|C|荷|nrc.nl|大報|
VRT NWS|BE|P|荷/英|vrt.be|公共廣播|
Le Soir|BE|C|法|lesoir.be|大報|
SWI swissinfo|CH|P|多語|swissinfo.ch|公共國際服務|
Neue Zürcher Zeitung|CH|C|德|nzz.ch|大報|
ORF|AT|P|德|orf.at|公共廣播|
Der Standard|AT|C|德|derstandard.at|大報|
Luxemburger Wort|LU|C|德/法|wort.lu|大報|
ANSA|IT|C|義/英|ansa.it|合作社通訊社|
RAI News|IT|P|義|rainews.it|公共廣播|
Corriere della Sera|IT|C|義|corriere.it|大報|
la Repubblica|IT|C|義|repubblica.it|大報|
IrpiMedia|IT|I|義|irpimedia.irpi.eu|非營利調查|
EFE|ES|S|西/英|efe.com|國營通訊社|
RTVE|ES|P|西|rtve.es|公共廣播|
El País|ES|C|西/英|elpais.com|大報|
El Mundo|ES|C|西|elmundo.es|大報|
elDiario.es|ES|I|西|eldiario.es|會員支持|
Lusa|PT|S|葡|lusa.pt|通訊社（國家控股）|
Público|PT|C|葡|publico.pt|大報|
ERT|GR|P|希|ertnews.gr|公共廣播|
Kathimerini|GR|C|希/英|ekathimerini.com|大報|
Reporters United|GR|I|希/英|reportersunited.gr|獨立調查網絡|
Times of Malta|MT|C|英|timesofmalta.com|大報|
The Shift News|MT|I|英|theshiftnews.com|獨立調查|
Cyprus Mail|CY|C|英|cyprus-mail.com|英文報|
Vatican News|VA|S|多語|vaticannews.va|教廷官方|
Sveriges Television SVT|SE|P|瑞典|svt.se|公共電視|
Dagens Nyheter|SE|C|瑞典|dn.se|大報|
NRK|NO|P|挪威|nrk.no|公共廣播|
Aftenposten|NO|C|挪威|aftenposten.no|大報|
DR|DK|P|丹麥|dr.dk|公共廣播|
Politiken|DK|C|丹麥|politiken.dk|大報|
Yle|FI|P|芬/瑞/英|yle.fi|公共廣播|
Helsingin Sanomat|FI|C|芬|hs.fi|大報|
RÚV|IS|P|冰島|ruv.is|公共廣播|
TASS 塔斯社|RU|S|俄/英|tass.com|國營通訊社|
RT|RU|S|多語|rt.com|國營國際台（歐盟等地禁播）|
RIA Novosti|RU|S|俄|ria.ru|國營通訊社|
Kommersant|RU|C|俄|kommersant.ru|財經報紙|
Meduza|LV|I|俄/英|meduza.io|流亡俄語媒體|
Novaya Gazeta Europe|LV|I|俄/英|novayagazeta.eu|《新報》流亡團隊（原《新報》總編 Muratov 獲 2021 諾貝爾和平獎）|
The Insider|LV|I|俄/英|theins.ru|流亡調查媒體|歐洲新聞獎
Ukrinform|UA|S|烏/多語|ukrinform.net|國家通訊社|
Suspilne|UA|P|烏/英|suspilne.media|公共廣播|
The Kyiv Independent|UA|I|英|kyivindependent.com|獨立媒體|
Ukrainska Pravda|UA|I|烏/英|pravda.com.ua|網路報紙|
BelTA|BY|S|俄/英|belta.by|國營通訊社|
Zerkalo|BY|I|俄|zerkalo.io|流亡獨立媒體|
PAP 波蘭通訊社|PL|S|波/英|pap.pl|國家通訊社|
Gazeta Wyborcza|PL|C|波|wyborcza.pl|大報|
OKO.press|PL|I|波|oko.press|非營利查核與調查|
Czech Radio iROZHLAS|CZ|P|捷|irozhlas.cz|公共廣播|
Denník N|SK|I|斯洛伐克|dennikn.sk|訂閱制獨立報|
MTI / hirado.hu|HU|S|匈|hirado.hu|公營媒體體系|
Telex|HU|I|匈/英|telex.hu|獨立網媒|
Direkt36|HU|I|匈/英|direkt36.hu|非營利調查|
Átlátszó|HU|I|匈/英|atlatszo.hu|非營利調查|
RISE Project|RO|I|羅|riseproject.ro|調查報導|
Recorder|RO|I|羅|recorder.ro|獨立影音媒體|
BTA 保加利亞通訊社|BG|S|保/英|bta.bg|國家通訊社|
Capital|BG|C|保|capital.bg|財經週報|
Tanjug|RS|S|塞/英|tanjug.rs|通訊社|
KRIK|RS|I|塞/英|krik.rs|調查報導|歐洲新聞獎
HINA|HR|S|克/英|hina.hr|國家通訊社|
CIN 調查報導中心|BA|I|波士尼亞/英|cin.ba|非營利調查|
Balkan Insight BIRN|XX|I|多語|balkaninsight.com|巴爾幹調查網絡|
OCCRP|XX|I|英/多語|occrp.org|跨國組織犯罪調查網|參與巴拿馬文件跨國報導（該系列獲 2017 普立茲獎）
Koha|XK|C|阿爾巴尼亞|koha.net|大報|
Reporter.al|AL|I|阿爾巴尼亞/英|reporter.al|BIRN 阿爾巴尼亞|
ZdG Ziarul de Gardă|MD|I|羅/俄|zdg.md|調查報紙|
LRT|LT|P|立/英|lrt.lt|公共廣播|
LSM|LV|P|拉/英|lsm.lv|公共廣播|
ERR|EE|P|愛/英|err.ee|公共廣播|
Civil.ge|GE|I|喬/英|civil.ge|非營利新聞網|
Hetq|AM|I|亞美尼亞/英|hetq.am|調查媒體|
AZERTAC|AZ|S|亞塞拜然/英|azertag.az|國家通訊社|
美聯社 AP|US|I|多語|apnews.com|非營利合作社通訊社|普立茲獎（多次）
紐約時報 The New York Times|US|C|英/中|nytimes.com|大報|普立茲獎（多次）
華盛頓郵報 The Washington Post|US|C|英|washingtonpost.com|大報|普立茲獎（多次）
華爾街日報 WSJ|US|C|英/中|wsj.com|News Corp|普立茲獎（多次）
CNN|US|C|英|cnn.com|商業新聞台|
Fox News|US|C|英|foxnews.com|保守派商業台|
NBC News|US|C|英|nbcnews.com|商業媒體|
ABC News|US|C|英|abcnews.go.com|商業媒體|
CBS News|US|C|英|cbsnews.com|商業媒體|
Bloomberg|US|C|英|bloomberg.com|財經通訊社|
NPR|US|P|英|npr.org|公共廣播|
PBS NewsHour|US|P|英|pbs.org|公共電視|
美國之音 VOA|US|S|多語|voanews.com|政府資助（2025 年起大幅縮減）|
自由亞洲電台 RFA|US|S|多語|rfa.org|政府資助（2025 年起營運受重大影響）|
ProPublica|US|I|英|propublica.org|非營利調查|普立茲獎（多次）
ICIJ 國際調查記者同盟|US|I|英|icij.org|跨國調查網絡|普立茲獎（巴拿馬文件，2017）
The Marshall Project|US|I|英|themarshallproject.org|刑事司法非營利|普立茲獎
CBC / Radio-Canada|CA|P|英/法|cbc.ca|公共廣播|
The Globe and Mail|CA|C|英|theglobeandmail.com|大報|
The Canadian Press|CA|C|英/法|thecanadianpress.com|通訊社|
The Narwhal|CA|I|英|thenarwhal.ca|環境非營利媒體|
El Universal|MX|C|西|eluniversal.com.mx|大報|
La Jornada|MX|C|西|jornada.com.mx|左派報紙|
Animal Político|MX|I|西|animalpolitico.com|獨立網媒|
Aristegui Noticias|MX|I|西|aristeguinoticias.com|獨立新聞網|
Plaza Pública|GT|I|西|plazapublica.com.gt|大學支持的獨立媒體|
Prensa Libre|GT|C|西|prensalibre.com|大報|
El Faro|SV|I|西/英|elfaro.net|獨立調查媒體|哥倫比亞大學 Maria Moors Cabot 獎
Contracorriente|HN|I|西/英|contracorriente.red|獨立媒體|
Confidencial|NI|I|西/英|confidencial.digital|流亡獨立媒體|Ortega y Gasset 新聞獎（創辦人 C. F. Chamorro）
La Nación|CR|C|西|nacion.com|大報|
La Prensa|PA|C|西|prensa.com|大報|
Granma|CU|S|西/多語|granma.cu|古共機關報|
Prensa Latina|CU|S|西/多語|prensa-latina.cu|官方通訊社|
14ymedio|CU|I|西|14ymedio.com|獨立網媒|
AyiboPost|HT|I|法/克里奧|ayibopost.com|獨立媒體|
Listín Diario|DO|C|西|listindiario.com|大報|
Jamaica Gleaner|JM|C|英|jamaica-gleaner.com|大報|
Trinidad Express|TT|C|英|trinidadexpress.com|大報|
El Tiempo|CO|C|西|eltiempo.com|大報|
El Espectador|CO|C|西|elespectador.com|大報|
La Silla Vacía|CO|I|西|lasillavacia.com|獨立政治媒體|
Cerosetenta|CO|I|西|cerosetenta.uniandes.edu.co|大學支持媒體|
Efecto Cocuyo|VE|I|西|efectococuyo.com|獨立媒體|
Armando.info|VE|I|西|armando.info|調查報導|
teleSUR|VE|S|西/英|telesurtv.net|多國政府出資、總部在卡拉卡斯|
GK|EC|I|西|gk.city|獨立媒體|
El Universo|EC|C|西|eluniverso.com|大報|
Andina|PE|S|西/英|andina.pe|官方通訊社|
El Comercio|PE|C|西|elcomercio.pe|大報|
IDL-Reporteros|PE|I|西|idl-reporteros.pe|調查報導|
Ojo Público|PE|I|西|ojo-publico.com|調查報導|
ABI 玻利維亞通訊社|BO|S|西|abi.bo|官方通訊社|
Agência Brasil|BR|P|葡/英|agenciabrasil.ebc.com.br|公共通訊社|
Folha de S.Paulo|BR|C|葡/英|folha.uol.com.br|大報|
O Globo|BR|C|葡|oglobo.globo.com|大報|
Agência Pública|BR|I|葡/英|apublica.org|非營利調查|
ABC Color|PY|C|西|abc.com.py|大報|
la diaria|UY|I|西|ladiaria.com.uy|合作社報紙|
Clarín|AR|C|西|clarin.com|大報|
La Nación（阿根廷）|AR|C|西|lanacion.com.ar|大報|
Chequeado|AR|I|西|chequeado.com|非營利查核|
CIPER|CL|I|西|ciperchile.cl|調查報導中心|
La Tercera|CL|C|西|latercera.com|大報|
ABC Australia|AU|P|英|abc.net.au|公共廣播|
SBS News|AU|P|英/多語|sbs.com.au|公共廣播|
The Sydney Morning Herald|AU|C|英|smh.com.au|Nine 集團|
The Australian|AU|C|英|theaustralian.com.au|News Corp|
RNZ|NZ|P|英/毛利|rnz.co.nz|公共廣播|
The New Zealand Herald|NZ|C|英|nzherald.co.nz|大報|
The Fiji Times|FJ|C|英|fijitimes.com.fj|大報|
Post-Courier|PG|C|英|postcourier.com.pg|大報|
Samoa Observer|WS|C|英|samoaobserver.ws|大報|
Solomon Star|SB|C|英|solomonstarnews.com|大報|
Vanuatu Daily Post|VU|C|英|dailypost.vu|大報|
`;
