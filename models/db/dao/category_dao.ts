import JsonDataBundle from '~/models/json_data_bundle';
import TxnDao from '~/models/db/dao/txn_dao';
import Category from '~/models/db/eo/category';
import SubCategory from '~/models/db/eo/sub_category';

export default class CategoryDao {
    static API_UPSERT = '/category/upsert';
    static API_DELETE = '/category/delete';
    static API_UPDATE_ORDER = '/category/update_order';
    static API_MERGE = '/category/merge';
    static API_IMPORT_DEFAULT = '/category/import_default';

    _data = reactive<Category[]>([]);
    _idMap = reactive<{ [key: string]: Category }>({});
    _childIdMap = reactive<{ [key: string]: SubCategory }>({});

    putFromDb: (categoryJson: any) => void = (categoryJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        for (let key in this._childIdMap) {
            delete this._childIdMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (categoryJson === undefined || categoryJson.length === 0) return;
        categoryJson.forEach((item: any) => {
            const category = Category.fromJson(item);
            this._idMap[category.id!] = category;
            this._data.push(category);
            category.subCategories.forEach((subCategory) => {
                this._childIdMap[subCategory.id!] = subCategory;
            });
        });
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

    getGrouped: () => { [key: string]: Category[] } = () => {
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

    updateGroupedOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const group = this._data.find((item) => item.id === id)?.group;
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
            this._data.forEach((item) => item.order = categoryOrderMap[item.id!] ?? item.order);
        }
    }
}