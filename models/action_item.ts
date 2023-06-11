export default interface ActionItem {
    text: string;
    style?: string | null;
    onClick: (input?: any) => void;
}