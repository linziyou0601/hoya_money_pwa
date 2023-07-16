import UserData from '~/models/db/user_data';

export default class UserDao {
    userData = reactive<UserData>(new UserData());

    putFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.userData.cloneFrom(UserData.fromJson(json));
    }
}