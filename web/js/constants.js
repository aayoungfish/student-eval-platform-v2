window.AppConstants = {
  classIds: ["401", "402", "403", "404", "405"],
  classPromoteMap: { "301": "401", "302": "402", "303": "403", "304": "404" },
  GROUP_COUNT: 11,
  GROUP_COLORS: [
    "#dbeafe", "#fce7f3", "#dcfce7", "#fef3c7", "#ede9fe",
    "#ffe4e6", "#e0f2fe", "#f3e8ff", "#ecfccb", "#ffedd5", "#e0e7ff"
  ],
  MAX_BAR_SCORE: 12,
  VIDEO_PRIZE_MAX_PER_SESSION: 3,
  // 空白奖品槽位（可在抽奖页直接编辑）
  blankLotteryIndices: [10, 12, 13, 14],
  defaultRosters: {
    "405": [
      { id: "1", name: "阚柏宸", gender: "boy" },
      { id: "2", name: "李前澎", gender: "boy" },
      { id: "3", name: "朱宇道", gender: "boy" },
      { id: "4", name: "朱珞屹", gender: "boy" },
      { id: "5", name: "屠轩铭", gender: "boy" },
      { id: "6", name: "黄彬宁", gender: "boy" },
      { id: "7", name: "丁泽洛", gender: "boy" },
      { id: "8", name: "谭越", gender: "boy" },
      { id: "9", name: "周奕帆", gender: "boy" },
      { id: "10", name: "焦徐图", gender: "boy" },
      { id: "11", name: "王维岳", gender: "boy" },
      { id: "12", name: "朱晨安", gender: "boy" },
      { id: "13", name: "胡奕辰", gender: "boy" },
      { id: "14", name: "王逸伦", gender: "boy" },
      { id: "15", name: "周奕轩", gender: "boy" },
      { id: "16", name: "赵梓霖", gender: "boy" },
      { id: "17", name: "高一白", gender: "boy" },
      { id: "18", name: "严宸屹", gender: "boy" },
      { id: "19", name: "朱柏睿", gender: "boy" },
      { id: "20", name: "李康岳", gender: "boy" },
      { id: "21", name: "邱梓睿", gender: "boy" },
      { id: "22", name: "凌景珵", gender: "boy" },
      { id: "23", name: "藏酉酉", gender: "boy" },
      { id: "24", name: "李天翊", gender: "boy" },
      { id: "25", name: "李悟", gender: "boy" },
      { id: "26", name: "项未已", gender: "boy" },
      { id: "27", name: "王梓雯", gender: "girl" },
      { id: "28", name: "李芮宁", gender: "girl" },
      { id: "29", name: "汤轶涵", gender: "girl" },
      { id: "30", name: "朱怡然", gender: "girl" },
      { id: "31", name: "滑一涵", gender: "girl" },
      { id: "32", name: "林哲冉", gender: "girl" },
      { id: "33", name: "张亦姝", gender: "girl" },
      { id: "34", name: "胡艺馨", gender: "girl" },
      { id: "35", name: "郑榟琂", gender: "girl" },
      { id: "36", name: "高原原", gender: "girl" },
      { id: "37", name: "石心依", gender: "girl" },
      { id: "38", name: "王思晶", gender: "girl" },
      { id: "39", name: "戚茗茗", gender: "girl" },
      { id: "40", name: "周佩希", gender: "girl" },
      { id: "41", name: "潘语晗", gender: "girl" },
      { id: "42", name: "朱子橦", gender: "girl" },
      { id: "43", name: "石馨然", gender: "girl" },
      { id: "44", name: "陈畅予", gender: "girl" },
      { id: "45", name: "许恺翊", gender: "girl" }
    ]
  },
  lotteryItems: [
    "礼物兑换券(精美树叶书签1个)",
    "课堂计分员券(负责为小组加分减分一堂课)",
    "视频兑换券(如果课堂有空余的时间，可以播放科学小视频)",
    "Yyds表扬券(让老师联系家长，大力表扬1次)",
    "糖果兑换券(可兑换任意糖果1颗)",
    "礼物兑换券(精美树叶书签1个)",
    "课堂计分员券(负责为小组加分减分一堂课)",
    "小零食兑换券(可兑换任意小零食1包)",
    "文具兑换券(可兑换1任意文具盲盒)",
    "积分双倍券(当天的积分翻倍)",
    "",
    "糖果兑换券(可兑换任意糖果1颗)",
    "",
    "",
    "",
    "视频兑换券(如果课堂有空余的时间，可以播放科学小视频)"
  ],
  rewardImages: [
    { name: "精美书签", url: "./assets/rewards/jingmei-shuqian.png" },
    { name: "课堂记分员", url: "./assets/rewards/ketang-jifenyuan.png" },
    { name: "老师表扬", url: "./assets/rewards/laoshi-biaoyang.png" },
    { name: "糖果奖励", url: "./assets/rewards/tangguo-jiangli.png" },
    { name: "小零食礼包", url: "./assets/rewards/xiaolingshi-libao.png" },
    { name: "科学小视频", url: "./assets/rewards/kexue-xiaoshipin.png" },
    { name: "文具盲盒", url: "./assets/rewards/wenju-manghe.png" }
  ],
  defaultOssConfig: {
    // auto = 先探测同源数据服务，探测不到自动回退 OSS 直连；可强制 "api" 或 "oss"
    mode: "auto",
    ossBucket: "student-score-cal",
    ossRegion: "oss-cn-hangzhou",
    ossObjectKey: "student-eval/data.json",
    ossReadUrl: "https://student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json",
    ossWriteUrl: "https://student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json",
    ossWriteToken: "",
    // 同源数据服务（server/index.js 提供）：浏览器只访问网站自己的域名
    dataApiUrl: "./api/data",
    apiHealthUrl: "./api/health",
    // 若服务端设置了 WRITE_TOKEN，这里填同样的值
    apiWriteToken: "",
    // Render 免费版会休眠冷启动，同源请求给足超时
    apiTimeoutMs: 25000,
    // 同源快照：只访问网站自己的域名，用于校园网未放行 OSS 域名时兜底
    sameOriginSnapshotUrl: "./data.json",
    // OSS 直连请求超时（毫秒），避免校园网把连接挂住时页面一直转圈
    requestTimeoutMs: 8000
  },
  defaultRankConfig: [
    { name: "平民", min: 0, max: 9.9, color: "#e5e7eb" },
    { name: "学徒", min: 10, max: 19.9, color: "#dbeafe" },
    { name: "魔法师", min: 20, max: 29.9, color: "#c7d2fe" },
    { name: "侦探家", min: 30, max: 39.9, color: "#fde68a" },
    { name: "预言家", min: 40, max: 49.9, color: "#fdba74" },
    { name: "发明家", min: 50, max: 59.9, color: "#fca5a5" },
    { name: "科学家", min: 60, max: 100000, color: "#ddd6fe" }
  ]
};
