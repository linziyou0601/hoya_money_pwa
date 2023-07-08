export default class UserData {

    static API_UPSERT = '/user/upsert';

    id: string | null;
    user_id: string | null;
    currency: string;
    language: string;
    theme: string;
  
    constructor() {
      this.id = null;
      this.user_id = null;
      this.currency = 'TWD';
      this.language = 'zh-TW';
      this.theme = 'system';
    }

    static fromJson(json: any): UserData {
      const user = new UserData();
      user.id = json._id;
      user.user_id = json.user_id;
      user.currency = json.currency ?? 'TWD';
      user.language = json.language ?? 'zh-TW';
      user.theme = json.theme ?? 'system';
      return user;
    }
  
    cloneFrom: (user: UserData) => UserData = (user) => {
      this.id = user.id;
      this.user_id = user.user_id;
      this.currency = user.currency;
      this.language = user.language;
      this.theme = user.theme;
      return this;
    }
  
    toJson: () => any = () => {
      return {
        _id: this.id,
        user_id: this.user_id,
        currency: this.currency,
        language: this.language,
        theme: this.theme,
      }
    }
  }
  