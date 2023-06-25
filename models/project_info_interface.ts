export default interface ProjectInfoInterface {
  start: Date;
  end: Date;
  periodKey: string;
  lowerBoundBalance: number;
  balance: number;
  spent: number;
  typeSpent: { [type: string]: number };
  avgPerDay: number;
}