export default class UserData {

    static API_UPSERT = '/user/upsert';

    id: string | null;
    currency: string;
    language: string;
    theme: string;
    agreementAgreed: boolean = false;
    user_id: string | null;
  
    constructor() {
      this.id = null;
      this.currency = 'TWD';
      this.language = 'zh-TW';
      this.theme = 'system';
      this.agreementAgreed = false;
      this.user_id = null;
    }

    static fromJson(json: any): UserData {
      const user = new UserData();
      user.id = json._id;
      user.currency = json.currency ?? 'TWD';
      user.language = json.language ?? 'zh-TW';
      user.theme = json.theme ?? 'system';
      user.agreementAgreed = json.agreementAgreed ?? false;
      user.user_id = json.user_id;
      return user;
    }
  
    cloneFrom: (user: UserData) => UserData = (user) => {
      this.id = user.id;
      this.currency = user.currency;
      this.language = user.language;
      this.theme = user.theme;
      this.agreementAgreed = user.agreementAgreed;
      this.user_id = user.user_id;
      return this;
    }
  
    toJson: () => any = () => {
      return {
        _id: this.id,
        currency: this.currency,
        language: this.language,
        theme: this.theme,
        agreementAgreed: this.agreementAgreed,
        user_id: this.user_id,
      }
    }
  }
  