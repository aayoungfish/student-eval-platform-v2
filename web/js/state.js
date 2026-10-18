const { defaultRankConfig, defaultOssConfig, lotteryItems: defaultLotteryItems } = window.AppConstants;

window.AppState = {
  state: {
    currentClass: "401",
    currentUnit: 1,
    rankingClass: "401",
    classes: {},
    progressAwards: {},
    rankConfig: JSON.parse(JSON.stringify(defaultRankConfig)),
    storageConfig: { ...defaultOssConfig },
    seatingClass: "401",
    seating: {},
    schoolYear: 4,
    lotteryItems: JSON.parse(JSON.stringify(defaultLotteryItems)),
    wheel: {
      spinning: false,
      currentDeg: 0
    }
  },
  createEmptyUnit() {
    return { homework: 0, classwork: 0, practice: 0, bonus: 0 };
  },
  createEmptyUnits() {
    return {
      1: window.AppState.createEmptyUnit(),
      2: window.AppState.createEmptyUnit(),
      3: window.AppState.createEmptyUnit()
    };
  },
  ensureStudentUnits(student) {
    if (!student.units || typeof student.units !== "object") student.units = {};
    [1, 2, 3].forEach((id) => {
      if (!student.units[id]) student.units[id] = window.AppState.createEmptyUnit();
    });
    return student;
  },
  createStudent() {
    return {
      id: "",
      name: "",
      lotteryChances: 0,
      corrected: true,
      units: window.AppState.createEmptyUnits()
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
