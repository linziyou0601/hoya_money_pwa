export default class UserData {

    id: string | null;
    user_id: string | null;
  
    constructor() {
      this.id = null;
      this.user_id = null;
    }

    static fromJson(json: any): UserData {
      const user = new UserData();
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
  