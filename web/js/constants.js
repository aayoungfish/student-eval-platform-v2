window.AppConstants = {
  classIds: ["401", "402", "403", "404"],
  classPromoteMap: { "301": "401", "302": "402", "303": "403", "304": "404" },
  GROUP_COUNT: 11,
  GROUP_COLORS: [
    "#dbeafe", "#fce7f3", "#dcfce7", "#fef3c7", "#ede9fe",
    "#ffe4e6", "#e0f2fe", "#f3e8ff", "#ecfccb", "#ffedd5", "#e0e7ff"
  ],
  MAX_BAR_SCORE: 12,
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
  "故事时间券(由老师或者同学讲一个有趣的故事1分钟)",
  "糖果兑换券(可兑换任意糖果1颗)",
  "认真吃饭卡(吃饭的时候排第一)",
  "一日导演卡(可以写小故事，让老师帮你ai生成)",
  "友谊小卡(和好朋友合影，并获得电子照片)",
  "视频兑换券(如果课堂有空余的时间，可以播放科学小视频)"
  ],
  rewardImages: [
    { name: "精美书签", url: "./assets/rewards/jingmei-shuqian.png" },
    { name: "课堂记分员", url: "./assets/rewards/ketang-jifenyuan.png" },
    { name: "老师表扬", url: "./assets/rewards/laoshi-biaoyang.png" },
    { name: "糖果奖励", url: "./assets/rewards/tangguo-jiangli.png" },
    { name: "小零食礼包", url: "./assets/rewards/xiaolingshi-libao.png" },
    { name: "故事时间", url: "./assets/rewards/gushi-shijian.png" },
    { name: "科学小视频", url: "./assets/rewards/kexue-xiaoshipin.png" },
    { name: "文具盲盒", url: "./assets/rewards/wenju-manghe.png" },
  ],
  defaultOssConfig: {
    mode: "oss",
    ossBucket: "student-score-cal",
    ossRegion: "oss-cn-hangzhou",
    ossObjectKey: "student-eval/data.json",
    ossReadUrl: "https://student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json",
    ossWriteUrl: "https://student-score-cal.oss-cn-hangzhou.aliyuncs.com/student-eval/data.json",
    ossWriteToken: ""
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
