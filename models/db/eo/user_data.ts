export default class UserData {
    id: string | null;
    currency: string;
    language: string;
    theme: string;
    email: string | null;
    agreementAgreed: string | null;
    user_id: string | null;
  
    constructor() {
      this.id = null;
      this.currency = 'TWD';
      this.language = 'zh-TW';
      this.theme = 'system';
      this.email = null;
      this.agreementAgreed = null;
      this.user_id = null;
    }

    static fromJson(json: any): UserData {
      const user = new UserData();
      user.id = json._id;
      user.currency = json.currency ?? 'TWD';
      user.language = json.language ?? 'zh-TW';
      user.theme = json.theme ?? 'system';
      user.email = json.email;
      user.agreementAgreed = json.agreementAgreed;
      user.user_id = json.user_id;
      return user;
    }
  
    cloneFrom: (user: UserData) => UserData = (user) => {
      this.id = user.id;
      this.currency = user.currency;
      this.language = user.language;
      this.theme = user.theme;
      this.email = user.email;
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
        email: this.email,
        agreementAgreed: this.agreementAgreed,
        user_id: this.user_id,
      }
    }
  }
  