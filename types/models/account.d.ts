export class Account {
    id: number;
    name: string;
    currency: string;
    group: string;
    iconPath: string;
    iconColor: string;
    comment: string;
    initialBalance: number;
    billClosingDate: number;
    paymentDueDate: number | null;
    toBeCounted: boolean;
    toBeShown: boolean;
    order: number;
    // 
    user_id: string;
}
