export interface WaterProgram {
  program: 'A' | 'B' | 'C' | 'D';
  programName: string;
  startTime: string;
  duration: number;
  days: string[];
}

export type WaterSchedule = {
  programs: WaterProgram[];
};
