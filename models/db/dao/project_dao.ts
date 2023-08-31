import { ComposerTranslation } from 'vue-i18n';
import DB from '~/models/db/db';

import JsonDataBundle from '~/models/json_data_bundle';
import Project from '~/models/db/eo/project';
import TxnHeader from '~/models/db/eo/txn_header';

export default class ProjectDao {
    static API_UPSERT = '/project/upsert';
    static API_DELETE = '/project/delete';
    static API_UPDATE_ORDER = '/project/update_order';

    private _data = reactive<Project[]>([]);
    private _idMap = reactive<{ [key: string]: Project }>({});

    constructor(private db: DB) {}

    /* ====================================================================================================
    * DB操作
    * ==================================================================================================== */
    async upsert(data: Project): Promise<void> {
        await this.db.useApiPost(ProjectDao.API_UPSERT, {
            project: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['projects']);
    }

    async updateGroupedOrder(id: string, oldIndex: number, newIndex: number): Promise<void> {
        const foundProject: Project | undefined = this.get(id);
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
            // 更新資料庫
            await this.db.useApiPost(ProjectDao.API_UPDATE_ORDER, {
                projects : projects.map((item) => {
                    item.user_id = this.db.getUserId()!;
                    item.order = projectOrderMap[item.id!] ?? item.order;
                    return item.toJson();
                })
            });
        }
        await this.db.getAllDataFromDb(['projects']);
    }

    async delete(data: Project): Promise<void> {
        await this.db.useApiPost(ProjectDao.API_DELETE, {
            project: data.putUid(this.db.getUserId()!).toJson(),
        });
        await this.db.getAllDataFromDb(['projects', 'txnHeaders', 'periodics']);
    }

    /* ====================================================================================================
    * 快取操作
    * ==================================================================================================== */
    initCache(): void {
        // 清空temp map
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
        this._data.length = 0;
        // 建立物件
        const projects = this.db.cachedDao.dbCache.projects ?? [];
        projects.forEach((item: any) => {
            const project = Project.fromJson(item);
            this._idMap[project.id!] = project;
            this._data.push(project);
        });
    }

    clearCache(): void {
        this._data.length = 0;
        for (let key in this._idMap) {
            delete this._idMap[key];
        }
    }

    initRelation(): void {
        this._data.forEach((item) => item.setTxnDetails(this.db.txnDao.getAllDetails()));
        // 重新計算類別預算
        const expenseCategories = this.db.categoryDao.getGrouped()['支出'] ?? [];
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

    /* ====================================================================================================
    * 其他操作
    * ==================================================================================================== */
    getGrouped(spcDate?: Date): { [key: string]: Project[] } {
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

    getOverspendMessage(t: ComposerTranslation, currentTxn: TxnHeader) {
        const alertContentTexts = [];
        for (const txnD of currentTxn.txnDetails) {
            if (!txnD.project_id) continue;

            const project = this.get(txnD.project_id);
            if (!project || project.totalBudget === 0) continue;

            const projectInfo = project.getProjectInfo(currentTxn.datetime);
            if (!projectInfo) continue;

            // ---------- overspends ----------
            const projectContentTexts = [];
            if (projectInfo.balance <= projectInfo.lowerBoundBalance) {
                projectContentTexts.push(t("message.budget_overspend_whole_budget"));
            }

            for (const key in projectInfo.typeSpent) {
                if (!project.typeBudgets[key] || project.typeBudgets[key] === 0) continue;
                if (!this.db.categoryDao.checkExists(key)) continue;
                if (projectInfo.typeSpent[key] >= project.typeBudgets[key]! * (1 - project.threshold)) {
                    projectContentTexts.push(this.db.categoryDao.get(key)?.name ?? "");
                }
            }
            if (projectContentTexts.length !== 0) {
                alertContentTexts.push(
                    t("message.budget_overspend_project_content_text", {
                    project_name: project.name,
                    overspends: projectContentTexts.join(", "),
                    })
                );
            }
        }

        // ---------- low budget ----------
        if (alertContentTexts.length !== 0) {
            return t("message.budget_overspend_alert_content_text", {
                project_concat_str: alertContentTexts.join(", "),
            });
        } else {
            return "";
        }
    }
}