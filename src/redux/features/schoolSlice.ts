import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface StudentItem {
  id: string;
  name: string;
  grade: string;
  rollNumber: string;
}

interface SchoolState {
  schoolName: string;
  academicYear: string;
  students: StudentItem[];
  selectedGrade: string;
}

const initialState: SchoolState = {
  schoolName: "Ideal International School",
  academicYear: "2026-2027",
  students: [
    { id: "1", name: "Rahim Ahmed", grade: "Class 10", rollNumber: "101" },
    { id: "2", name: "Fatima Khan", grade: "Class 10", rollNumber: "102" },
    { id: "3", name: "Tanvir Hasan", grade: "Class 9", rollNumber: "901" },
  ],
  selectedGrade: "All",
};

export const schoolSlice = createSlice({
  name: "school",
  initialState,
  reducers: {
    setSchoolName: (state, action: PayloadAction<string>) => {
      state.schoolName = action.payload;
    },
    setSelectedGrade: (state, action: PayloadAction<string>) => {
      state.selectedGrade = action.payload;
    },
    addStudent: (state, action: PayloadAction<StudentItem>) => {
      state.students.push(action.payload);
    },
    removeStudent: (state, action: PayloadAction<string>) => {
      state.students = state.students.filter((s) => s.id !== action.payload);
    },
  },
});

export const { setSchoolName, setSelectedGrade, addStudent, removeStudent } = schoolSlice.actions;
export default schoolSlice.reducer;
