import JsonDataBundle from '~/models/json_data_bundle';
import DB from '~/models/db/db';
import CategoryDao from '~/models/db/dao/category_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import Project from '~/models/db/eo/project';

export default class ProjectDao {
    static API_UPSERT = '/project/upsert';
    static API_DELETE = '/project/delete';
    static API_UPDATE_ORDER = '/project/update_order';

    db: DB;
    _data = reactive<Project[]>([]);
    _idMap = reactive<{ [key: string]: Project }>({});

    constructor(db: DB) {
        this.db = db;
    }

    putFromDb: (projectJson: any) => void = (projectJson) => {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        if (projectJson === undefined || projectJson.length === 0) return;
        projectJson.forEach((item: any) => {
            const project = Project.fromJson(item);
            this._idMap[project.id!] = project;
            this._data.push(project);
        });
    }

    initTxnDetailsRelation: (txnDao: TxnDao) => void = (txnDao) => {
        this._data.forEach((item) => item.setTxnDetails(txnDao.getAllDetails()));
    }

    initCategoryBudgets: (categoryDao: CategoryDao) => void = (categoryDao) => {
        // 重新計算類別預算
        const expenseCategories = categoryDao.getGrouped()['支出'];
        this._data.forEach((item) => {
            item.initCategoryBudgets(expenseCategories)
            item.setCacheRateMap(this.db.cachedDao.cacheRateMap);
        });
    }

    getAll(): Project[] {
        return this._data;
    }

    get(id: string): Project | undefined {
        return this._idMap[id];
    }

    getGrouped: (spcDate?: Date) => { [key: string]: Project[] } = (spcDate) => {
        const today = spcDate ?? new Date();
        const map = this._data.reduce((acc: { [key: string]: Project[] }, item: Project) => {
            const group: string = item.getGroup(today);
            acc[group] ??= [];
            acc[group].push(item);
            return acc;
        }, {})
        return Object.keys(JsonDataBundle.projectGroupItemMap).reduce((acc: { [key: string]: Project[] }, key: string) => {
            if (map[key]) {
                acc[key] = map[key];
                acc[key].sort((a, b) => a.order - b.order);
            }
            return acc;
        }, {});
    };

    updateGroupedOrder: (id: string, oldIndex: number, newIndex: number) => void = (id, oldIndex, newIndex) => {
        const foundProject: Project | undefined = this._data.find((item) => item.id === id);
        const group: string | undefined = foundProject?.getGroup();
        if (group) {
            // 交換順序
            const projects = [...this.getGrouped()[group]];
            // 從oldIndex開始刪除1個元素後取出，再從newIndex開始刪除0個元素，並插入剛剛取出的元素
            projects.splice(newIndex, 0, projects.splice(oldIndex, 1)[0]);
            // 重新排序
            let orderIndex = 1;
            const projectOrderMap = projects.reduce((acc: { [key: string]: number }, item: Project) => {
                acc[item.id!] = orderIndex++;
                return acc;
            }, {});
            this._data.forEach((item) => item.order = projectOrderMap[item.id!] ?? item.order);
        }
    }
}