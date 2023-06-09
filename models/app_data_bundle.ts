import Account from '~/models/account';

export default class AppDataBundle {
    accounts: Account[] = [];

    constructor() {
        this.accounts = [];
    }

    putAccountFromDb(json : any) {
        this.accounts.length = 0;
        this.accounts.push(...json.map((item: any) => Account.fromJson(item)));
    }
}