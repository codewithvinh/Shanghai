/* Trip data — shared across pages */
var PINS = window.PINS = {
  homeinn_hz: {
    group: "hotel",
    k: "khách sạn Hàng Châu · 08–10/01 · 2 đêm",
    vi: "Wuxingwan Hotel (West Lake Hangzhou Hubin Yongjin Plaza Branch)",
    name: "Wuxingwan Hotel (West Lake Hangzhou Hubin Yongjin Plaza Branch)",
    amapPoiId: "B0J09AOKZX",
    didi: {
      hotel: "五星湾酒店(杭州西湖湖滨涌金广场店)",
      building: "杭州涌金广场",
      address: "杭州市上城区延安路135号涌金广场",
      instruction: "麻烦送我到涌金广场一楼入口，我住在五楼的五星湾酒店。"
    },
    zh: "浙江杭州上城区延安路135号涌金广场5楼",
    tel: "+86-17366636580",
    img: "img/sight-westlake.jpg",
    lat: "30.246850", lng: "120.163650"
  },
  wuzhen_visitor: {
    group: "hotel",
    k: "khách sạn Ô Trấn · giao vali ở đây",
    vi: "Trung tâm khách Tây Sách",
    name: "乌镇西栅景区1号游客服务中心",
    zh: "浙江省桐乡市乌镇西栅游客服务中心",
    img: "img/hotel-wuzhen.jpg",
    tel: "+86-573-88731088",
    lat: "30.748054", lng: "120.489158",
    amap: "https://www.amap.com/?p=B0H6ORT05Y,30.748054,120.489158,%E4%B9%8C%E9%95%87%E8%A5%BF%E6%A0%85%E6%99%AF%E5%8C%BA1%E5%8F%B7%E6%B8%B8%E5%AE%A2%E6%9C%8D%E5%8A%A1%E4%B8%AD%E5%BF%83,%E4%B9%8C%E9%95%87%E8%A5%BF%E6%A0%85%E5%A4%A7%E8%A1%97129%E5%8F%B7%E8%A5%BF%E6%A0%85%E6%99%AF%E5%8C%BA%E5%86%85"
  },
  sushi_sh: {
    group: "hotel", k: "Thượng Hải · 11–13/01 · Đã chốt",
    vi: "Sushi Light Luxury Hotel (Shanghai Bund City God Temple)",
    name: "宿适轻奢酒店(上海外滩城隍庙店)", zh: "上海市黄浦区丽水路1号，近人民路",
    tel: "+86-21-68800999", lat: "31.228817", lng: "121.491035"
  },
  pvg: { group: "transit", k: "Sân bay", vi: "sân bay Phố Đông, nhà ga 2", name: "上海浦东国际机场T2", zh: "上海浦东国际机场T2航站楼", img: "img/transit-pvg.jpg", lat: "31.144343", lng: "121.808273" },
  hongqiao_hub: { group: "transit", k: "Xuống bus đêm", vi: "Trung tâm giao thông Hồng Kiều Đông", name: "虹桥枢纽东交通中心", zh: "上海市闵行区虹桥枢纽东交通中心", img: "img/transit-pvg.jpg", lat: "31.193464", lng: "121.326675" },
  hongqiao_station: { group: "transit", k: "Ga tàu", vi: "Ga Hồng Kiều", name: "上海虹桥站", zh: "上海虹桥站", img: "img/transit-pvg.jpg", lat: "31.193964", lng: "121.320081" },
  hz_east: { group: "transit", k: "G3059 · 08/01 · đến 08:32", vi: "Hàng Châu Đông", name: "杭州东站", zh: "杭州东站", img: "img/sight-westlake.jpg", lat: "30.291167", lng: "120.212494" },
  hz_chengzhan_bus: {
    group: "transit", k: "10/01 lên xe khách", vi: "Bến 城站 (gần KS)",
    name: "杭州城站汽车客运站", zh: "杭州市上城区环城东路12号杭州城站汽车客运站",
    img: "img/sight-qinghefang.jpg", tel: "0571-87068785",
    lat: "30.244250", lng: "120.181850"
  },
  hz_east_bus: {
    group: "transit", k: "10/01 bến dự phòng", vi: "Bến xe khách ga Đông",
    name: "杭州长运火车东站公路汽车站", zh: "杭州火车东站东广场G层北侧杭州长运公路汽车站",
    img: "img/sight-westlake.jpg", tel: "0571-87650505"
  },
  tongxiang: { group: "transit", k: "Chỉ khi lỡ xe khách", vi: "Ga Đồng Hương", name: "桐乡站", zh: "桐乡站", img: "img/sight-wuzhen.jpg" },
  wuzhen_p1: {
    group: "transit", k: "11/01 lên xe khách", vi: "Bãi 1 Tây Sách",
    name: "乌镇西栅景区1号停车场", zh: "浙江省桐乡市乌镇西栅景区1号停车场",
    img: "img/sight-wuzhen.jpg"
  },
  sh_south: { group: "transit", k: "Xe khách tới đây", vi: "Bến Nam Thượng Hải", name: "上海长途客运南站", zh: "上海长途客运南站", img: "img/sight-lujiazui.jpg", lat: "31.152591", lng: "121.433298" },
  liulang: {
    group: "sight", k: "08/01 sáng", vi: "Liễu Lãng Văn Oanh",
    name: "杭州西湖风景名胜区-柳浪闻莺", zh: "杭州市西湖区南山路87号柳浪闻莺",
    img: "img/sight-westlake.jpg", lat: "30.240389", lng: "120.156326",
    amap: "https://www.amap.com/?p=B023B0247C,30.240389,120.156326,%E6%9D%AD%E5%B7%9E%E8%A5%BF%E6%B9%96%E9%A3%8E%E6%99%AF%E5%90%8D%E8%83%9C%E5%8C%BA-%E6%9F%B3%E6%B5%AA%E9%97%BB%E8%8E%BA,%E5%8D%97%E5%B1%B1%E8%B7%AF87%E5%8F%B7"
  },
  liulang_south_gate: {
    group: "sight", k: "08/01 sáng · điểm bắt đầu tuyến Tây Hồ",
    vi: "Cổng Nam Liễu Lãng Văn Oanh", name: "柳浪闻莺南门",
    zh: "杭州市西湖区柳浪闻莺南门",
    img: "img/sight-westlake.jpg", lat: "30.239900", lng: "120.156200"
  },
  leifeng: {
    group: "sight", k: "08/01 sáng · Tháp Lôi Phong", vi: "Tháp Lôi Phong · 雷峰塔",
    name: "雷峰塔", zh: "杭州市西湖区南山路15号雷峰塔",
    img: "img/sight-westlake.jpg", lat: "30.231400", lng: "120.149000",
    dishes: ["Vé tham khảo ~40 tệ/người, kiểm tra giá khi đến"]
  },
  changqiao_park: {
    group: "sight", k: "08/01 sáng · góc ngắm Tháp Lôi Phong miễn phí",
    vi: "Công viên Trường Kiều", name: "长桥公园", zh: "杭州市西湖区南山路长桥公园",
    img: "img/sight-westlake.jpg", lat: "30.232400", lng: "120.153500"
  },
  huagang_guanyu: {
    group: "sight", k: "08/01 sáng · vườn ven hồ miễn phí",
    vi: "Hoa Cảng Quan Ngư", name: "花港观鱼", zh: "杭州市西湖区杨公堤花港观鱼",
    img: "img/sight-westlake.jpg", lat: "30.231700", lng: "120.142300"
  },
  yanggong_causeway: {
    group: "sight", k: "08/01 sáng · chọn đoạn đẹp để dạo",
    vi: "Đê Dương Công", name: "杨公堤", zh: "杭州市西湖区杨公堤",
    img: "img/sight-westlake.jpg", lat: "30.245000", lng: "120.137500"
  },
  quyuan_fenghe: {
    group: "sight", k: "08/01 sáng · vườn ven hồ",
    vi: "Khúc Viện Phong Hà", name: "曲院风荷", zh: "杭州市西湖区北山街89号曲院风荷",
    img: "img/sight-westlake.jpg", lat: "30.258000", lng: "120.139500"
  },
  beishan_street: {
    group: "sight", k: "08/01 trưa · nghỉ chân ngắm hồ",
    vi: "Đường Bắc Sơn", name: "北山街", zh: "杭州市西湖区北山街",
    img: "img/sight-westlake.jpg", lat: "30.258300", lng: "120.150500"
  },
  duanqiao: { group: "sight", k: "08/01 sáng", vi: "Đoạn Kiều", name: "断桥", zh: "杭州市西湖区北山路断桥残雪", img: "img/sight-westlake.jpg", lat: "30.258151", lng: "120.151347" },
  botanical_garden: {
    group: "sight", k: "09/01 chiều", vi: "Vườn thực vật Hàng Châu · Cổng Bắc",
    name: "杭州植物园(北门)", zh: "杭州市西湖区桃源岭1号杭州植物园(北门)",
    lat: "30.255465", lng: "120.124269", amap: "https://www.amap.com/place/B0FFHKJ8LN"
  },
  tea_street: { group: "sight", k: "dọc đường 09/01", vi: "Hữu Thánh Quan Lộ", name: "佑圣观路", zh: "杭州市上城区佑圣观路", img: "img/sight-qinghefang.jpg" },
  qinghefang: {
    group: "sight", k: "08/01 chiều", vi: "Thanh Hà Phường",
    name: "清河坊历史文化特色街区", zh: "杭州市上城区河坊街180号清河坊",
    img: "img/sight-qinghefang.jpg", lat: "30.239827", lng: "120.169899",
    amap: "https://www.amap.com/?p=B023B07SJZ,30.239827,120.169899,%E6%B8%85%E6%B2%B3%E5%9D%8A%E5%8E%86%E5%8F%B2%E6%96%87%E5%8C%96%E7%89%B9%E8%89%B2%E8%A1%97%E5%8C%BA,%E6%B2%B3%E5%9D%8A%E8%A1%97180%E5%8F%B7"
  },
  dujinsheng: { group: "sight", k: "dọc đường 09/01", vi: "Đô Cẩm Sinh (lụa)", name: "都锦生", zh: "杭州市上城区龙游路48号都锦生", img: "img/sight-qinghefang.jpg" },
  wuzhen_xizha: {
    group: "sight", k: "10–11/01", vi: "Tây Sách",
    name: "乌镇西栅景区", zh: "浙江省桐乡市乌镇石佛南路18号西栅景区",
    img: "img/sight-wuzhen.jpg", lat: "30.750270", lng: "120.484263",
    amap: "https://www.amap.com/?p=B023D02SCY,30.750270,120.484263,%E4%B9%8C%E9%95%87%E8%A5%BF%E6%A0%85%E6%99%AF%E5%8C%BA,%E7%9F%B3%E4%BD%9B%E5%8D%97%E8%B7%AF18%E5%8F%B7"
  },
  bund: {
    group: "sight", k: "11/01 tối", vi: "Bến Thượng Hải",
    name: "外滩", zh: "上海市黄浦区中山东一路外滩",
    img: "img/sight-bund.jpg", lat: "31.233516", lng: "121.492127",
    amap: "https://www.amap.com/?p=B00155FXB3,31.233516,121.492127,%E5%A4%96%E6%BB%A9,%E4%B8%AD%E5%B1%B1%E4%B8%9C%E4%B8%80%E8%B7%AF"
  },
  lujiazui: { group: "sight", k: "11/01 tối", vi: "Lục Gia Chủy — cầu đi bộ / Minh Châu", name: "陆家嘴", zh: "上海市浦东新区陆家嘴环路步行桥", img: "img/sight-lujiazui.jpg", lat: "31.239700", lng: "121.499800" },
  disney: {
    group: "sight", k: "12/01 cả ngày", vi: "Shanghai Disneyland",
    name: "上海迪士尼乐园", zh: "上海市浦东新区申迪西路753号上海迪士尼乐园",
    img: "img/sight-disney.jpg", lat: "31.143212", lng: "121.660294",
    amap: "https://www.amap.com/?p=B0KDJ78DYD,31.143212,121.660294,%E4%B8%8A%E6%B5%B7%E8%BF%AA%E5%A3%AB%E5%B0%BC%E4%B9%90%E5%9B%AD,%E7%94%B3%E8%BF%AA%E8%A5%BF%E8%B7%AF753%E5%8F%B7%E4%B8%8A%E6%B5%B7%E8%BF%AA%E5%A3%AB%E5%B0%BC%E5%BA%A6%E5%81%87%E5%8C%BA"
  },
  wukang: { group: "sight", k: "13/01 sáng", vi: "Tòa Vũ Khang", name: "武康大楼", zh: "上海市徐汇区武康路武康大楼", img: "img/sight-wukang.jpg", lat: "31.204430", lng: "121.438278" },
  xintiandi: { group: "sight", k: "13/01 chiều", vi: "Tân Thiên Địa", name: "新天地", zh: "上海市黄浦区太仓路181弄新天地", img: "img/sight-xintiandi.jpg", lat: "31.220351", lng: "121.474491" },
  tianzifang: { group: "sight", k: "13/01 chiều", vi: "Điền Tử Phường", name: "田子坊", zh: "上海市黄浦区泰康路210弄田子坊", img: "img/sight-xintiandi.jpg", lat: "31.207800", lng: "121.469200" },
  nanjing_walk: { group: "sight", k: "11/01 · dạo phố", vi: "Phố đi bộ Nam Kinh Lộ", name: "南京路步行街", zh: "上海市黄浦区南京东路步行街", lat: "31.235600", lng: "121.479500" },
  qixin: {
    group: "food", kind: "eat", area: "hz_hubin", k: "Trưa 09/01", vi: "Qixin Lao Nong Tang · 齐心老弄堂面馆",
    name: "齐心老弄堂面馆", zh: "杭州市上城区湖滨 齐心老弄堂面馆",
    lat: "30.254650", lng: "120.163950"
  },
  xinfeng: {
    group: "food", kind: "eat", area: "hz_hubin", k: "Sáng 09–10/01", vi: "Tân Phong · 新丰小吃",
    name: "新丰小吃", zh: "杭州市上城区延安路新丰小吃",
    img: "img/food-waipojia.jpg", lat: "30.248500", lng: "120.164200",
    dishes: ["小笼包 ~10", "生煎 ~10"]
  },
  xinbailu: {
    group: "food", kind: "eat", area: "hz_hubin", k: "Tối 08/01", vi: "Tân Bạch Lộc · 新白鹿餐厅 IN77",
    name: "新白鹿餐厅(湖滨银泰in77店)", zh: "杭州市上城区延安路258号湖滨银泰in77新白鹿餐厅",
    img: "img/food-greentea.jpg", lat: "30.253500", lng: "120.164800",
    dishes: ["糖醋排骨", "蛋黄鸡翅", "干锅花菜", "蟹黄豆腐"]
  },
  qingzhi: {
    group: "sight", k: "08/01 chiều · kem tay", vi: "Tiệm kem tay Qingzhi · 青稚护手霜",
    name: "青稚护手霜(河坊街店)", zh: "杭州市上城区河坊街青稚护手霜",
    img: "img/sight-qinghefang.jpg", lat: "30.239750", lng: "120.169450"
  },
  zhiweiguan: {
    group: "food", kind: "eat", area: "hz_hubin", k: "09/01 chiều · bánh trà", vi: "Bánh trà Zhiweiguan · 知味观总店",
    name: "知味观(总店)", zh: "杭州市上城区仁和路83号知味观",
    img: "img/sight-qinghefang.jpg", lat: "30.254950", lng: "120.162100",
    dishes: ["龙井茶酥", "桂花糕", "定胜糕"]
  },
  yuyuan_gate1: {
    group: "sight", k: "13/01 · mua quà", vi: "Cổng 1 phố chợ Dự Viên",
    name: "豫园商城(1号门)", zh: "上海市黄浦区方浜中路265号豫园商城1号门",
    lat: "31.227691", lng: "121.491489"
  },
  yuyuan: {
    group: "sight", k: "13/01 tối — ghim cổng 5", vi: "Dự Viên thương thành",
    name: "豫园商城5号门", zh: "上海市黄浦区豫园商城5号门",
    img: "img/sight-yuyuan.jpg", lat: "31.226425", lng: "121.491239",
    amap: "https://www.amap.com/?p=B0FFJURK3P,31.226425,121.491239,%E8%B1%AB%E5%9B%AD%E5%95%86%E5%9F%8E,%E6%96%B9%E6%B5%9C%E4%B8%AD%E8%B7%AF265%E5%8F%B7"
  },
  waipojia: {
    group: "food", kind: "eat", area: "hz_duanqiao", k: "Trưa 08/01", vi: "Grandma's Home / 外婆家 Đoạn Kiều",
    name: "外婆家(西湖断桥店)", zh: "杭州市西湖区北山路10号外婆家",
    img: "img/food-waipojia.jpg", lat: "30.259385", lng: "120.152510",
    amap: "https://www.amap.com/?p=B0KAFHC5Y9,30.259385,120.152510,%E5%A4%96%E5%A9%86%E5%AE%B6(%E8%A5%BF%E6%B9%96%E6%96%AD%E6%A1%A5%E5%BA%97),%E5%8C%97%E5%B1%B1%E8%A1%9710%E5%8F%B7",
    dishes: ["红烧肉 35", "龙井虾仁 40", "茶香鸡 35", "小笼包 10"]
  },
  xinzhouji: {
    group: "food", kind: "eat", area: "hz_qinghefang", k: "Dự phòng", vi: "Tân Châu Ký / 新周记 Cổ Lâu",
    name: "新周记·巷子里的江南味(鼓楼店)", zh: "杭州市上城区十五奎巷3号新周记",
    img: "img/food-xinzhouji.jpg", lat: "30.238027", lng: "120.170421",
    amap: "https://www.amap.com/?p=B0FFF4XZMX,30.238027,120.170421,%E6%96%B0%E5%91%A8%E8%AE%B0%C2%B7%E5%B7%B7%E5%AD%90%E9%87%8C%E7%9A%84%E6%B1%9F%E5%8D%97%E5%91%B3(%E9%BC%93%E6%A5%BC%E5%BA%97),%E5%8D%81%E4%BA%94%E5%A5%8E%E5%B7%B72-3%E5%8F%B7"
  },
  greentea: {
    group: "food", kind: "eat", area: "hz_hubin", k: "Tối 08/01", vi: "Green Tea / 绿茶 IN77",
    name: "绿茶餐厅(杭州湖滨in77店)", zh: "杭州市上城区延安路258号湖滨银泰IN77 C区三楼绿茶",
    img: "img/food-greentea.jpg", lat: "30.253246", lng: "120.165468",
    amap: "https://www.amap.com/?p=B0J09RYXWE,30.253246,120.165468,%E7%BB%BF%E8%8C%B6%E9%A4%90%E5%8E%85(%E6%9D%AD%E5%B7%9E%E6%B9%96%E6%BB%A8in77%E5%BA%97),%E5%BB%B6%E5%AE%89%E8%B7%AF258%E5%8F%B7%E6%B9%96%E6%BB%A8%E9%93%B6%E6%B3%B0in77C%E5%8C%BA%E4%B8%89%E6%A5%BC",
    dishes: ["绿茶烤鸡 45", "东坡肉 40", "石锅豆腐 30", "面包诱惑 25"]
  },
  ahma_in77: {
    group: "food", kind: "drink", area: "hz_hubin", k: "Chiều 08/01 · trà sữa tay", vi: "Ah Ma Handmade · 阿嬷手作 (湖滨 in77 C区)",
    name: "阿嬷手作(湖滨银泰in77店)", zh: "杭州市上城区延安路258号湖滨银泰in77C区F1",
    img: "img/food-greentea.jpg", lat: "30.253300", lng: "120.165500",
    dishes: ["打·米麻薯 ~28", "抹茶浓奶 ~28"]
  },
  heytea_in77: {
    group: "food", kind: "drink", area: "hz_hubin", k: "Chiều 09/01 · trà sữa", vi: "HEYTEA · 喜茶 (湖滨 in77 B区)",
    name: "喜茶(湖滨银泰in77B区店)", zh: "杭州市上城区延安路245号湖滨银泰in77B区负一层138室",
    img: "img/sight-qinghefang.jpg", lat: "30.252700", lng: "120.167200", tel: "+86-571-89779485",
    dishes: ["Brown sugar / 芝士奶盖 ~22"]
  },
  butterful: {
    group: "food", kind: "eat", area: "hz_hubin", k: "08/01 chiều · bánh ngọt", vi: "Butterful & Creamorous · 黄油与面包 IN77",
    name: "黄油与面包(湖滨银泰in77店)", zh: "杭州市上城区延安路239号湖滨银泰IN77黄油与面包",
    img: "img/food-greentea.jpg", lat: "30.254200", lng: "120.163800",
    dishes: ["Croissant ~26"]
  },
  chagee_hubin: {
    group: "food", kind: "drink", area: "hz_hubin", k: "Trà sữa 08–09/01", vi: "CHAGEE Hồ Tân",
    name: "霸王茶姬CHAGEE", zh: "杭州市上城区湖滨银泰in77霸王茶姬",
    img: "img/sight-qinghefang.jpg", lat: "30.253800", lng: "120.164500",
    dishes: ["伯牙绝弦 ~20"]
  },
  manner_dingan: {
    group: "food", kind: "drink", area: "hz_hubin", k: "Cà phê sáng", vi: "Manner Coffee gần Định An",
    name: "Manner Coffee", zh: "杭州市上城区定安路Manner咖啡",
    img: "img/sight-westlake.jpg", lat: "30.246200", lng: "120.166500",
    dishes: ["SOE Latte ~18"]
  },
  sanbao: {
    group: "food", kind: "eat", area: "hz_wulin", k: "Tối 09/01", vi: "Cua Tam Bảo / 蟹叁寳 Vũ Lâm",
    name: "蟹叁寳·蟹黄捞饭(杭州武林店)", zh: "杭州市拱墅区武林路129号蟹叁寳",
    img: "img/food-sanbao.jpg", lat: "30.260480", lng: "120.159890",
    amap: "https://www.amap.com/?p=B0J6SM1E1H,30.260480,120.159890,%E8%9F%B9%E5%8F%81%E5%AF%B3%C2%B7%E8%9F%B9%E9%BB%84%E6%8D%9E%E9%A5%AD(%E6%9D%AD%E5%B7%9E%E6%AD%A6%E6%9E%97%E5%BA%97),%E6%AD%A6%E6%9E%97%E8%B7%AF129%E5%8F%B7",
    dishes: ["蟹黄捞饭 / 面 88"]
  },
  dachafan: {
    group: "food", kind: "eat", area: "wz_xizha", k: "Tối 10/01", vi: "Dai Cha Fun — vịt quay",
    name: "大茶饭", zh: "浙江省桐乡市乌镇西栅大街612号大茶饭",
    img: "img/food-greentea.jpg", lat: "30.751600", lng: "120.481800",
    amap: "https://surl.amap.com/7vU4xfA1q8E7"
  },
  shusheng: {
    group: "food", kind: "eat", area: "wz_xizha", k: "Tối 10/01", vi: "Thư Sinh — mì cừu",
    name: "书生灯面", zh: "乌镇西栅大街216号书生灯面", img: "img/food-sanbao.jpg", lat: "30.750500", lng: "120.484800"
  },
  qiaoliqiao_tea: {
    group: "food", kind: "drink", area: "wz_xizha", k: "Trà Ô Trấn", vi: "Kiều Lý Kiều trà lâu tầng 2",
    name: "桥里桥茶楼", zh: "乌镇西栅桥里桥茶楼二楼",
    img: "img/sight-wuzhen.jpg", lat: "30.751200", lng: "120.483200",
    dishes: ["龙井 + 定胜糕 ~30/2"]
  },
  yuxingji: {
    group: "food", kind: "eat", area: "sh_bund", k: "Tối 11/01", vi: "Dụ Hưng Ký / 裕兴记 — cơm cua",
    name: "裕兴记·蟹黄面馆(外滩店)", zh: "上海市黄浦区四川中路410号裕兴记",
    img: "img/food-yuxingji.jpg", lat: "31.238965", lng: "121.487579",
    amap: "https://www.amap.com/?p=B0JUVH6ICN,31.238965,121.487579,%E8%A3%95%E5%85%B4%E8%AE%B0%C2%B7%E8%9F%B9%E9%BB%84%E9%9D%A2%E9%A6%86(%E5%A4%96%E6%BB%A9%E5%BA%97),%E5%9B%9B%E5%B7%9D%E4%B8%AD%E8%B7%AF410%E5%8F%B7",
    dishes: ["蟹粉饭", "蟹黄面 78 — chia đôi"]
  },
  shengjian: {
    group: "food", kind: "eat", area: "sh_bund", k: "Sáng 13/01", vi: "Tiểu Dương sinh tiễn",
    name: "小杨生煎(上海宁波路店)", zh: "上海市黄浦区宁波路178号小杨生煎",
    img: "img/food-shengjian.jpg", lat: "31.239273", lng: "121.483806",
    amap: "https://www.amap.com/?p=B00155HPX3,31.239273,121.483806,%E5%B0%8F%E6%9D%A8%E7%94%9F%E7%85%8E(%E4%B8%8A%E6%B5%B7%E5%AE%81%E6%B3%A2%E8%B7%AF%E5%BA%97),%E5%AE%81%E6%B3%A2%E8%B7%AF178%E5%8F%B7"
  },
  luckin_bund: {
    group: "food", kind: "drink", area: "sh_bund", k: "Sáng 12/01", vi: "Luckin gần khách sạn",
    name: "瑞幸咖啡Luckin", zh: "上海市黄浦区豫园/南京东路瑞幸咖啡",
    img: "img/sight-bund.jpg", lat: "31.228600", lng: "121.490200",
    dishes: ["Iced Latte"]
  },
  xiesanbao_sh: {
    group: "food", kind: "eat", area: "sh_bund", k: "Tối 11/01", vi: "Xiesanbao / 蟹叁寳 Thượng Hải",
    name: "蟹叁寳·蟹黄捞饭(南京东路店)", zh: "上海市黄浦区南京东路蟹叁寳",
    img: "img/food-sanbao.jpg", lat: "31.237800", lng: "121.485200",
    dishes: ["蟹黄捞饭", "蟹黄面"]
  },
  dahuchun: {
    group: "food", kind: "eat", area: "sh_yuyuan", k: "Sáng 12/01", vi: "Đại Hồ Xuân / 大壶春 (Dự Viên)",
    name: "大壶春(豫园店)", zh: "上海市黄浦区豫园大壶春",
    img: "img/food-shengjian.jpg", lat: "31.227500", lng: "121.492600",
    dishes: ["鲜肉生煎", "蟹粉生煎", "咖喱牛肉粉丝汤"]
  },
  dexing: {
    group: "food", kind: "eat", area: "sh_bund", k: "Sáng 13/01", vi: "Đức Hưng / 德兴面馆",
    name: "德兴馆(广东路店)", zh: "上海市黄浦区广东路471号德兴馆",
    img: "img/food-shengjian.jpg", lat: "31.233900", lng: "121.483600",
    dishes: ["葱油拌面", "焖肉面", "大排面"]
  },
  cafe_13demarzo: {
    group: "food", kind: "drink", area: "sh_wukang", k: "Sáng 13/01", vi: "Cà phê 13DE MARZO (An Phúc)",
    name: "13DE MARZO CAFE", zh: "上海市徐汇区安福路322号13DE MARZO",
    img: "img/sight-wukang.jpg", lat: "31.213400", lng: "121.440800",
    dishes: ["Cà phê gấu ~40"]
  },
  nanxiang: {
    group: "food", kind: "eat", area: "sh_yuyuan", k: "Chiều 13/01", vi: "Tiểu long bao Nam Tường / 南翔馒头店",
    name: "南翔馒头店(豫园店)", zh: "上海市黄浦区豫园路87号南翔馒头店",
    img: "img/sight-yuyuan.jpg", lat: "31.227300", lng: "121.492000",
    dishes: ["鲜肉小笼 ~45"]
  },
  ahma_yuyuan: {
    group: "food", kind: "drink", area: "sh_yuyuan", k: "Chiều 13/01 · trà sữa tay", vi: "Ah Ma Handmade · 阿嬷手作 (豫园店)",
    name: "阿嬷手作(豫园店)", zh: "上海市黄浦区方浜中路249号豫园百货1层阿嬷手作（靠近7号门）",
    img: "img/sight-yuyuan.jpg", lat: "31.227200", lng: "121.492500",
    dishes: ["打·米麻薯 ~28", "抹茶浓奶 ~28"]
  },
  molly_daimaru: {
    group: "food", kind: "drink", area: "sh_bund", k: "Chiều 11/01 · trà sữa hoa", vi: "Molly Tea · 茉莉奶白 (大丸 B2)",
    name: "茉莉奶白(新世界大丸百货B2店)", zh: "上海市黄浦区南京东路228号新世界大丸百货B2层B2F-02",
    img: "img/sight-bund.jpg", lat: "31.234900", lng: "121.477500",
    dishes: ["白兰 / 栀子 / 茉莉鲜奶 ~24"]
  },
  chagee_nanjing: {
    group: "food", kind: "drink", area: "sh_bund", k: "Chiều 11/01 · trà sữa", vi: "CHAGEE · 霸王茶姬 (第一百货, Nam Kinh Đông)",
    name: "CHAGEE霸王茶姬(上海第一百货商业中心店)", zh: "上海市黄浦区南京东路800号第一百货C馆1层（星巴克旁）",
    img: "img/sight-bund.jpg", lat: "31.236400", lng: "121.482000",
    dishes: ["White Peach Oolong ~20"]
  },
  zhuguangyu: {
    group: "food", kind: "eat", area: "sh_bund", k: "Tối 12/01 · lẩu khuya", vi: "Zhuguangyu Hot Pot Hall · 朱光玉火锅馆 (人民广场店)",
    name: "朱光玉火锅馆(人民广场店)", zh: "上海市黄浦区福州路555-1号朱光玉火锅馆",
    img: "img/food-fuxiaoguan.jpg", lat: "31.232950", lng: "121.481200",
    tel: "+86-21-53099980", amap: "https://www.amap.com/place/B0IR7Z996W",
    dishes: ["Lẩu Trùng Khánh · mở đến 02:00", "~120 tệ/người"]
  },
  fuxiaoguan: {
    group: "food", kind: "eat", area: "sh_huanghe", k: "Đêm 12/01", vi: "Phú Tiểu Quán",
    name: "富小馆烧烤·牛腩煲(黄河路店)", zh: "上海市黄浦区黄河路85号富小馆",
    img: "img/food-fuxiaoguan.jpg", lat: "31.234983", lng: "121.471008",
    amap: "https://www.amap.com/?p=B0K0Y7GEVU,31.234983,121.471008,%E5%AF%8C%E5%B0%8F%E9%A6%86%E7%83%A7%E7%83%A4%C2%B7%E7%89%9B%E8%85%A9%E7%85%B2(%E9%BB%84%E6%B2%B3%E8%B7%AF%E5%BA%97),%E9%BB%84%E6%B2%B3%E8%B7%AF5-87%E5%8F%B7"
  },
  hanxiang: {
    group: "food", kind: "eat", area: "sh_wukang", k: "Trưa 13/01", vi: "Hãn Tường — mì lươn",
    name: "瀚祥本帮面馆", zh: "上海市徐汇区淮海中路1861号瀚祥本帮面馆", img: "img/food-sanbao.jpg", lat: "31.204600", lng: "121.437500"
  },
  linlee_yuyuan: {
    group: "food", kind: "drink", area: "sh_yuyuan", k: "Chiều 13/01", vi: "LINLEE / trà sữa Dự Viên",
    name: "LINLEE", zh: "上海市黄浦区豫园商城LINLEE",
    img: "img/sight-yuyuan.jpg", lat: "31.227100", lng: "121.492200",
    dishes: ["Lemon tea"]
  },
  chagee_pvg: {
    group: "food", kind: "drink", area: "sh_pvg", k: "Tối 13/01", vi: "CHAGEE sân bay Phố Đông T2",
    name: "霸王茶姬CHAGEE T2", zh: "上海浦东国际机场T2航站楼霸王茶姬",
    img: "img/transit-pvg.jpg", lat: "31.144500", lng: "121.808500",
    dishes: ["伯牙绝弦 — ly cuối"]
  }
};

var FOOD_AREAS = window.FOOD_AREAS = [
  { id: "hz_duanqiao", title: "Hồ Tây · Đoạn Kiều", sub: "Hàng Châu · trưa 08/01", open: true },
  { id: "hz_hubin", title: "Hồ Tân · IN77", sub: "Hàng Châu · tối 08/01 + trà/cà phê", open: true },
  { id: "hz_qinghefang", title: "Thanh Hà Phường · Cổ Lâu", sub: "Hàng Châu · trưa 09/01", open: false },
  { id: "hz_wulin", title: "Vũ Lâm", sub: "Hàng Châu · tối 09/01", open: false },
  { id: "wz_xizha", title: "Ô Trấn Tây Sách", sub: "Ăn tối + trà lâu 10/01", open: false },
  { id: "sh_bund", title: "Bund · Nam Kinh Đông", sub: "Thượng Hải · gần khách sạn", open: true },
  { id: "sh_huanghe", title: "Hoàng Hà Lộ", sub: "Sau Disney · đêm 12/01", open: false },
  { id: "sh_wukang", title: "Vũ Khang · An Phúc", sub: "Trưa 13/01", open: false },
  { id: "sh_yuyuan", title: "Dự Viên thương thành", sub: "Chiều–tối 13/01", open: false },
  { id: "sh_pvg", title: "Sân bay Phố Đông T2", sub: "Ly cuối trước giờ bay", open: false }
];

var FOOD = window.FOOD = [
  {
    city: "Hàng Châu 08/01", items: [
      ["Trưa", "外婆家", "红烧肉 / 龙井虾仁 / 茶香鸡", "Gọi 1 phần và cơm, đủ 2 người"],
      ["Vặt", "清河坊", "定胜糕 / 桂花糕 / 糖葫芦", "Ăn thử, đừng thay cơm"],
      ["Vặt", "黄油与面包 IN77", "Bánh bơ", "Hot, chỉ ăn vặt"],
      ["Chiều", "阿嬷手作 in77 C区", "打·米麻薯 / 抹茶浓奶", "Trà sữa tay, chia đôi"],
      ["Tối", "绿茶 IN77", "绿茶烤鸡 / 东坡肉 / 面包诱惑", "Ngày mất ngủ — skip Vũ Lâm"]
    ]
  },
  {
    city: "Hàng Châu 09/01", items: [
      ["Sáng", "新丰小吃 / khách sạn", "小笼包 / 生煎", "Ngủ bù rồi ăn"],
      ["Trưa", "齐心老弄堂面馆", "Mì trộn / 生炒牛里脊拌川", "Hồ Tân, Didi ~15 phút"],
      ["Trà", "喜茶 in77 B区", "Brown sugar / 芝士奶盖", "Chia đôi 1 ly"],
      ["Trà", "霸王茶姬 in77 C3", "伯牙绝弦", "Mỗi người 1 ly"],
      ["Tối", "蟹叁寳 Vũ Lâm", "蟹黄捞饭 / 面 88 tệ", "1 tô và xlb cho 2 người"]
    ]
  },
  {
    city: "Ô Trấn 10–11/01", items: [
      ["Vặt", "Tây Sách", "定胜糕 / 桥里桥烧饼 / 滋啦啦", "Ăn nóng. Bánh nướng hay limit 2 cái/người"],
      ["Tối", "大茶饭", "Vịt quay ~45 tệ", "1 phần 2 đứa"],
      ["Tối", "书生灯面", "Mì cừu ~35 tệ/tô", "Trời lạnh, 1 người 1 tô"],
      ["Trà", "Kiều Lý Kiều", "龙井 và 定胜糕", "Tầng 2 ngắm thuyền"],
      ["Sáng 11", "khách sạn / 早茶客", "Set 30 tệ", "07:00–09:30"]
    ]
  },
  {
    city: "Thượng Hải 11–13/01", items: [
      ["Chiều 11", "Molly Tea · 茉莉奶白 (大丸 B2)", "白兰 / 栀子 / 茉莉鲜奶", "Hoa nhài, chia đôi 1 ly"],
      ["Chiều 11", "CHAGEE · 第一百货 Nam Kinh", "White Peach Oolong", "Mỗi người 1 ly"],
      ["Tối 11", "裕兴记", "蟹粉饭 (ưu tiên) / 蟹黄面", "Đừng 2 tô mì full giá"],
      ["Sáng 12", "LUCKIN", "Iced Latte", "Trước Disney"],
      ["12", "Trong Disney", "Cơm park và kem Zootopia", "Đắt, mang snack"],
      ["Sáng 13", "小杨生煎", "生煎包", "Nên thử"],
      ["Trưa 13", "瀚祥", "Mì lươn", "Cạnh Vũ Khang"],
      ["Chiều 13", "Dự Viên", "南翔小笼 / thịt xiên / LINLEE", "Ghim cổng 5"],
      ["Chiều 13", "阿嬷手作 Dự Viên (豫园百货 7号门)", "打·米麻薯 / 抹茶浓奶", "Ghé sau khi mua quà"],
      ["Tối 13", "CHAGEE sân bay Phố Đông, nhà ga 2", "伯牙绝弦", "Ly cuối"]
    ]
  }
];
