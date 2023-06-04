export default class Account {
    id: string;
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
    user_id: string | null;
  
    constructor() {
      this.id = '';
      this.name = '';
      this.currency = 'TWD';
      this.group = '現金';
      this.iconPath = 'assets/accounts/coins.png';
      this.iconColor = '#00aec4';
      this.comment = '';
      this.initialBalance = 0;
      this.billClosingDate = 31;
      this.paymentDueDate = null;
      this.toBeCounted = true;
      this.toBeShown = true;
      this.order = -1;
      this.user_id = null;
    }
  }
  