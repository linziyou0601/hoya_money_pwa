import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import CachedDao from '~/models/db/dao/cached_dao';
import UserDao from '~/models/db/dao/user_dao';
import AccountDao from '~/models/db/dao/account_dao';
import CategoryDao from '~/models/db/dao/category_dao';
import ProjectDao from '~/models/db/dao/project_dao';
import PeriodicDao from '~/models/db/dao/periodic_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import ReportCriterionDao from '~/models/db/dao/report_criterion_dao';

/* ====================================================================================================
 * ALL
 * ==================================================================================================== */
export default class DB {
    static API_GET_ALL_DATA = '/user/get_all_data';
    static API_IMPORT_DATA = '/user/import_data';

    cachedDao: CachedDao = new CachedDao();
    userDao: UserDao = new UserDao();
    accountDao: AccountDao = new AccountDao(this.cachedDao, this.userDao);
    categoryDao: CategoryDao = new CategoryDao();
    projectDao: ProjectDao = new ProjectDao(this.cachedDao);
    periodicDao: PeriodicDao = new PeriodicDao(this.accountDao, this.categoryDao, this.projectDao);
    txnDao: TxnDao = new TxnDao();
    reportCriterionDao: ReportCriterionDao = new ReportCriterionDao(this.cachedDao, this.userDao, this.accountDao, this.categoryDao, this.txnDao);

    getAllDataFromDb: (dataPromise: Promise<any>, exRatePromise: Promise<any>, t: ComposerTranslation) => Promise<void> 
            = async (dataPromise, exRatePromise, t) => {
        console.log('getData Start, now: ', new Date());
        const result = await dataPromise;
        const exRate = await exRatePromise;
        if (!result.message) {
            this.cachedDao.putExRateData(exRate);
            this.putAllDataFromDb(result.data, t);
            console.log('All End, now: ', new Date());
        }
    }

    putAllDataFromDb: (json: any, t: ComposerTranslation) => void = (json, t) => {
        // 建立資料物件
        this.userDao.putFromDb(json.user);
        this.accountDao.putFromDb(json.accounts);
        this.categoryDao.putFromDb(json.categories);
        this.projectDao.putFromDb(json.projects);
        this.periodicDao.putFromDb(json.periodics);
        this.txnDao.putFromDb(json.txnHeaders);
        this.reportCriterionDao.putFromDb(json.reportCriteria);

        // 重新計算類別預算
        this.projectDao.initCategoryBudgets(this.categoryDao);

        // 將Account、Category、SubCategory、Project放入TxnDetails
        this.txnDao.initTxnDetailsRelation(this.accountDao, this.categoryDao, this.projectDao);

        // 將TxnDetails放入Account、Category、Project
        this.accountDao.initTxnDetailsRelation(this.txnDao);
        this.categoryDao.initTxnDetailsRelation(this.txnDao);
        this.projectDao.initTxnDetailsRelation(this.txnDao);

        // 將Periodic放入TxnHeaders、並初始化meta
        this.txnDao.initPeriodicsRelation(this.periodicDao, t);

        // 將TxnHeaders放入Periodic
        this.periodicDao.initTxnHeadersRelation(this.txnDao);

        // 初始化ReportCriterion
        this.reportCriterionDao.initDefaultCriterion(t);
    }
}
