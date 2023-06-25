export default interface TagText {
  type: "text" | "icon";
  text?: string;
  icon?: string[];
  style?: string;
}