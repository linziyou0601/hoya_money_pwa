export default class HoyamoneyUser {

    id: string | null;
    user_id: string | null;
  
    constructor() {
      this.id = null;
      this.user_id = null;
    }

    static fromJson(json: any): HoyamoneyUser {
      const user = new HoyamoneyUser();
      user.id = json._id;
      user.user_id = json.user_id;
      return user;
    }
  
    toJson: () => any = () => {
      return {
        _id: this.id,
        user_id: this.user_id
      }
    }
  }
  