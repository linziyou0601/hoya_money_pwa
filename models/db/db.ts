import { ComposerTranslation } from 'vue-i18n';
import Utils from '~/models/utils';
import CachedDao from '~/models/db/dao/cached_dao';
import AnnouncementDao from '~/models/db/dao/announcement_dao';
import UserDao from '~/models/db/dao/user_dao';
import AccountDao from '~/models/db/dao/account_dao';
import CategoryDao from '~/models/db/dao/category_dao';
import ProjectDao from '~/models/db/dao/project_dao';
import PeriodicDao from '~/models/db/dao/periodic_dao';
import TxnDao from '~/models/db/dao/txn_dao';
import ReportCriterionDao from '~/models/db/dao/report_criterion_dao';
import StatisticSettingDao from '~/models/db/dao/statistic_setting_dao';

/* ====================================================================================================
 * ALL
 * ==================================================================================================== */
export default class DB {
    static API_GET_ALL_DATA = '/user/get_all_data';
    static API_IMPORT_DATA = '/user/import_data';
    static API_DELETE_ALL_DATA = '/user/delete_all_data';
    static API_DELETE_ALL_RECORD = '/user/delete_all_record';
    static API_DELETE_USER = '/user/delete_user';

    cachedDao: CachedDao = new CachedDao();
    announcementDao: AnnouncementDao = new AnnouncementDao();
    userDao: UserDao = new UserDao();
    accountDao: AccountDao = new AccountDao(this);
    categoryDao: CategoryDao = new CategoryDao();
    projectDao: ProjectDao = new ProjectDao(this);
    periodicDao: PeriodicDao = new PeriodicDao(this);
    txnDao: TxnDao = new TxnDao();
    reportCriterionDao: ReportCriterionDao = new ReportCriterionDao(this);
    statisticSettingDao: StatisticSettingDao = new StatisticSettingDao();

    getAllDataFromDb: (dataPromise: Promise<any>, exRatePromise: Promise<any>, t: ComposerTranslation) => Promise<void> 
            = async (dataPromise, exRatePromise, t) => {
        console.time('getAllDataFromDb');
        const [result, exRate] = await Promise.all([dataPromise, exRatePromise]);
        console.timeEnd('getAllDataFromDb');
        console.time('putAllDataFromDb');
        if (!result.message) {
            const data = result.data;
            this.cachedDao.putExRateData(exRate);
            this.cachedDao.putDbMeta(data.dbMeta ?? {});
            this.putAllDataFromDb(data, t);
        }
        console.timeEnd('putAllDataFromDb');
    }

    putAllDataFromDb: (json: any, t: ComposerTranslation) => void = (json, t) => {
        // 建立資料物件
        this.announcementDao.putFromDb(json.announcements);
        this.userDao.putFromDb(json.user);
        this.accountDao.putFromDb(json.accounts);
        this.categoryDao.putFromDb(json.categories);
        this.projectDao.putFromDb(json.projects);
        this.periodicDao.putFromDb(json.periodics);
        this.txnDao.putFromDb(json.txnHeaders);
        this.reportCriterionDao.putFromDb(json.reportCriteria);
        this.statisticSettingDao.putFromDb(json.statisticSettings);

        // 重新計算類別預算
        this.projectDao.initCategoryBudgets(this.categoryDao);

        // 將Account、Category、SubCategory、Project放入TxnDetails
        this.txnDao.initTxnDetailsRelation(this.accountDao, this.categoryDao, this.projectDao);

        // 將TxnDetails放入Account、Project
        this.accountDao.initTxnDetailsRelation(this.txnDao);
        this.projectDao.initTxnDetailsRelation(this.txnDao);

        // 將Periodic放入TxnHeaders、並初始化meta
        this.txnDao.initPeriodicsRelation(this.periodicDao, t);

        // 將TxnHeaders放入Periodic
        this.periodicDao.initTxnHeadersRelation(this.txnDao);

        // 初始化ReportCriterion
        this.reportCriterionDao.initDefaultCriterion(t);
    }

    getUserAgreementAgreed: () => string | null = () => {
        return this.userDao.userData.agreementAgreed;
    }

    getDbAgreementVersion: () => string | null = () => {
        return this.cachedDao.dbMetaMap.agreementVersion;
    }

    getExportData: () => any = () => {
        const accounts = this.accountDao.getAll().map((account) => account.toExportJson());
        const categories = this.categoryDao.getAll().map((category) => category.toExportJson());
        const projects = this.projectDao.getAll().map((project) => project.toExportJson());
        const periodics = this.periodicDao.getAll().map((periodic) => periodic.toExportJson());
        const txnHeaders = this.txnDao.getAll().map((txnHeader) => txnHeader.toExportJson());
        return {
            accounts,
            categories,
            projects,
            periodics,
            txnHeaders,
        }
    }

    getExportCsvData: (t: ComposerTranslation) => any[][] = (t) => {
        const rows = [];

        // 標題列
        const headers = [
          t("csv_header.currency"),
          t("csv_header.amount"),
          t("csv_header.category"),
          t("csv_header.sub_category"),
          t("csv_header.out_account"),
          t("csv_header.in_account"),
          t("csv_header.ex_rate_to_out"),
          t("csv_header.ex_rate_to_in"),
          t("csv_header.comment"),
          t("csv_header.project"),
          t("csv_header.date"),
          t("csv_header.total_to_be_counted")
        ];
        rows.push(headers);

        // 資料列
        const txndetails = this.txnDao.getAllDetails();
        const sortedTxnDetails = [...txndetails.sort((a, b) => Utils.isBefore(a.txnHeader?.datetime, b.txnHeader?.datetime) ? 1 : -1)];
        sortedTxnDetails.forEach((txnDetail) => {
            const data = [
                txnDetail.currency,
                txnDetail.amount,
                txnDetail.category?.name,
                txnDetail.subCategory?.name ?? '',
                txnDetail.outAccount?.name ?? '',
                txnDetail.inAccount?.name ?? '',
                txnDetail.exRateOut,
                txnDetail.exRateIn,
                txnDetail.txnHeader?.comment?.replace(/(\r\n|\n|\r)/gm, '\\n') ?? '',
                txnDetail.project?.name ?? '',
                Utils.yyyyMMddHHmmssTextFilter(txnDetail.txnHeader?.datetime),
                (txnDetail.toBeCounted) ? "yes" : "no",
            ];
            rows.push(data);
        });

        return rows;
    }
}
