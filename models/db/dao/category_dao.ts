import DB from '~/models/db/db';

import JsonDataBundle from '~/models/json_data_bundle';
import Category from '~/models/db/eo/category';
import SubCategory from '~/models/db/eo/sub_category';

export default class CategoryDao {
    static API_UPSERT = '/category/upsert';
    static API_DELETE = '/category/delete';
    static API_UPDATE_ORDER = '/category/update_order';
    static API_MERGE = '/category/merge';
    static API_IMPORT_DEFAULT = '/category/import_default';

    private _data = reactive<Category[]>([]);
    private _idMap = reactive<{ [key: string]: Category }>({});
    private _childIdMap = reactive<{ [key: string]: SubCategory }>({});

    constructor(private db: DB) {}

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    async upsert(data: Category): Promise<void> {
        await this.db.useApiPost(CategoryDao.API_UPSERT, {
            category: data.putUid(this.db.getUserId()!).toJson(),
            deleteSubCategoryIds: data.deleteSubCategories.map((item) => item.id),
            upsertSubCategories: data.subCategories.map((item) => item.putUid(this.db.getUserId()!).toJson()),
        });
        await this.db.getAllDataFromDb(['categories']);
    }

    async updateGroupedOrder(id: string, oldIndex: number, newIndex: number): Promise<void> {
        const foundCategory: Category | undefined = this.get(id);
        const group: string | undefined = foundCategory?.group;
        if (group) {
            // 交換順序
            const categories = [...this.getGrouped()[group]];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            categories.splice(newIndex, 0, categories.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const categoryOrderMap = categories.reduce((acc: { [key: string]: number }, item: Category) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            // 更新資料庫
            await this.db.useApiPost(CategoryDao.API_UPDATE_ORDER, {
                categories : categories.map((item) => {
                    item.user_id = this.db.getUserId()!;
                    item.order = categoryOrderMap[item.id!] ?? item.order;
                    return item.toJson();
                })
            });
        }
        await this.db.getAllDataFromDb(['categories']);
    }

    async delete(data: Category): Promise<void> {
        await this.db.useApiPost(CategoryDao.API_DELETE, {
            category: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['categories', 'txnHeaders', 'periodics']);
    }

    async importDefault(defaultCategories: Category[]): Promise<void> {
        await this.db.useApiPost(CategoryDao.API_IMPORT_DEFAULT, {
            categories: defaultCategories.map((item) => item.putUid(this.db.getUserId()!).toJsonWithChildren()),
        });
        await this.db.getAllDataFromDb(['categories']);
    }

    async merge(fromId: string, toId: string): Promise<void> {
        await this.db.useApiPost(CategoryDao.API_MERGE, {
            fromId,
            toId,
        });
        await this.db.getAllDataFromDb(['categories', 'txnHeaders', 'periodics']);
    }

    /* ====================================================================================================
    * 快取操作
    * ==================================================================================================== */
    initCache(): void {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        for (let key in this._childIdMap) {
            delete this._childIdMap[key];
        }
        this._data.length = 0;
        // 建立物件
        const categories = this.db.cachedDao.dbCache.categories ?? [];
        categories.forEach((item: any) => {
            const category = Category.fromJson(item);
            this._idMap[category.id!] = category;
            this._data.push(category);
            category.subCategories.forEach((subCategory) => {
                this._childIdMap[subCategory.id!] = subCategory;
            });
        });
    }

    clearCache(): void {
        this._data.length = 0;
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        for (let key in this._childIdMap) {
            delete this._childIdMap[key];
        }
    }

    getAll(): Category[] {
        return this._data;
    }

    get(id: string): Category | undefined {
        return this._idMap[id];
    }

    getChild(id: string): SubCategory | undefined {
        return this._childIdMap[id];
    }

    /* ====================================================================================================
    * 其他操作
    * ==================================================================================================== */
    checkExists(id: string): boolean {
        const mainOrSub = id?.replace('_NOSUB', '');
        return !!this._childIdMap[mainOrSub] || !!this._idMap[mainOrSub];
    }

    getName(id: string, noSubTitle = 'NOSUB'): string {
        const sub = this._childIdMap[id];
        if (sub) {
            return sub.name;
        }
        const main = this._idMap[id];
        if (main) {
            return main.name;
        }
        const mainOrSub = id?.replace('_NOSUB', '');
        if (this._idMap[mainOrSub]) {
            return noSubTitle;
        }
        return '';
    }

    getGroup(id: string): string {
        const mainOrSub = id?.replace('_NOSUB', '');
        const sub = this._childIdMap[mainOrSub];
        let mainId = sub ? sub.category_id! : mainOrSub;
        const main = this._idMap[mainId];
        return main ? main.group : '轉移';
    }

    getGrouped(): { [key: string]: Category[] } {
        const map = this._data.reduce((acc: { [key: string]: Category[] }, item: Category) => {
            acc[item.group] ??= [];
            acc[item.group].push(item);
            return acc;
        }, {})
        return Object.keys(JsonDataBundle.categoryGroupItemMap).reduce((acc: { [key: string]: Category[] }, key: string) => {
            if (map[key]) {
                acc[key] = map[key];
                acc[key].sort((a, b) => a.order - b.order);
            }
            return acc;
        }, {});
    }
}