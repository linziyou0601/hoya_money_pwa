import UserData from '~/models/db/eo/user_data';

export default class UserDao {
    static API_UPSERT = '/user/upsert';

    userData = reactive<UserData>(new UserData());

    putFromDb: (json: any) => void = (json) => {
        if (json === undefined || json.length === 0) return;
        this.userData.cloneFrom(UserData.fromJson(json));
    }
}