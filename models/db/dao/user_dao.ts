import DB from '~/models/db/db';

import UserData from '~/models/db/eo/user_data';

export default class UserDao {
    static API_UPSERT = '/user/upsert';

    userData = reactive<UserData>(new UserData());

    constructor(private db: DB) {}

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    initCache(): void {
        const data = this.db.cachedDao.dbCache.user;
        if (data) {
            this.userData.cloneFrom(UserData.fromJson(data));
        }
    }

    async upsert(): Promise<void> {
        await this.db.useApiPost(UserDao.API_UPSERT, {
            user: this.userData.toJson(),
        });
    }

    /* ====================================================================================================
    * 快取操作
    * ==================================================================================================== */
    clearCache(): void {
        this.userData.cloneFrom(new UserData());
    }

    /* ====================================================================================================
    * 其他操作
    * ==================================================================================================== */

}