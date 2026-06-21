const { defaultRankConfig } = window.AppConstants;

window.AppState = {
  state: {
    currentClass: "301",
    currentUnit: 1,
    rankingClass: "301",
    classes: {},
    progressAwards: {},
    rankConfig: JSON.parse(JSON.stringify(defaultRankConfig)),
    storageConfig: {
      mode: "local",
      ossBucket: "",
      ossRegion: "",
      ossObjectKey: "student-eval/data.json",
      ossReadUrl: "",
      ossWriteUrl: "",
      ossWriteToken: ""
    },
    wheel: {
      spinning: false,
      currentDeg: 0
    }
  },
  createEmptyUnit() {
    return { homework: 0, classwork: 0, practice: 0, bonus: 0 };
  },
  createStudent() {
    return {
      id: "",
      name: "",
      lotteryChances: 0,
      units: {
        1: window.AppState.createEmptyUnit(),
        2: window.AppState.createEmptyUnit(),
        3: window.AppState.createEmptyUnit()
      }
    };
  },
  ensureClass(classId) {
    if (!window.AppState.state.classes[classId]) window.AppState.state.classes[classId] = [];
  },
  getCurrentStudents() {
    window.AppState.ensureClass(window.AppState.state.currentClass);
    return window.AppState.state.classes[window.AppState.state.currentClass];
  }
};
