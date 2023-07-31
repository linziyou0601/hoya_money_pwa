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

export default class DB {
    static API_SYNC_DATA = '/user/sync_data';
    static API_GET_ALL_DATA = '/user/get_all_data';
    static API_IMPORT_DATA = '/user/import_data';
    static API_DELETE_ALL_RECORD = '/user/delete_all_record';
    static API_DELETE_ALL_DATA = '/user/delete_all_data';
    static API_DELETE_USER = '/user/delete_user';
    static API_GET_EX_RATE = '/getExRate';

    cachedDao: CachedDao = new CachedDao();
    announcementDao: AnnouncementDao = new AnnouncementDao(this);
    userDao: UserDao = new UserDao(this);
    accountDao: AccountDao = new AccountDao(this);
    categoryDao: CategoryDao = new CategoryDao(this);
    projectDao: ProjectDao = new ProjectDao(this);
    periodicDao: PeriodicDao = new PeriodicDao(this);
    txnDao: TxnDao = new TxnDao(this);
    reportCriterionDao: ReportCriterionDao = new ReportCriterionDao(this);
    statisticSettingDao: StatisticSettingDao = new StatisticSettingDao(this);

    localCache: any = {};
    useApiPost: (url: string, payload: any) => Promise<any> = async (url, payload) => { };

    setUseApiPost(useApiPost: (url: string, payload: any) => Promise<any>): void {
        this.useApiPost = useApiPost;
    }

    initAllData(t: ComposerTranslation): void {
        // 建立資料物件
        console.time('initCache');
        this.announcementDao.initCache()
        this.userDao.initCache()
        this.accountDao.initCache()
        this.categoryDao.initCache()
        this.projectDao.initCache()
        this.periodicDao.initCache()
        this.txnDao.initCache()
        this.reportCriterionDao.initCache()
        this.statisticSettingDao.initCache()
        console.timeEnd('initCache');

        // 初始化關聯
        console.time('initRelation');
        // 將Account、Category、SubCategory、Project放入TxnDetails
        this.txnDao.initDetailsRelation();
        // 將TxnDetails放入Account、Project
        this.accountDao.initRelation();
        this.projectDao.initRelation();
        // 將Periodic放入TxnHeaders、並初始化meta
        this.txnDao.initHeadersRelation(t);
        // 將TxnHeaders放入Periodic
        this.periodicDao.initRelation();
        // 初始化ReportCriterion
        this.reportCriterionDao.initDefaultCriterion(t);
        console.timeEnd('initRelation');
    }

    async getAllDataFromDb(): Promise<void> {
        console.time('getAllDataFromDb');
        const [resultExRate, resultDbData] = await Promise.all([
            this.useApiPost(DB.API_GET_EX_RATE, {}),
            this.useApiPost(DB.API_GET_ALL_DATA, {}),
        ]);
        console.timeEnd('getAllDataFromDb');

        console.time('putDbCache');
        this.cachedDao.putExRateData((resultExRate.message) ? {} : resultExRate.data);
        this.cachedDao.putDbCache((resultDbData.message) ? {} : resultDbData.data);
        console.timeEnd('putDbCache');
    }

    async importData(json: any): Promise<any> {
        return await this.useApiPost(DB.API_IMPORT_DATA, {
            accounts: json.accounts,
            categories: json.categories,
            projects: json.projects,
            periodics: json.periodics,
            txnHeaders: json.txnHeaders,
        });
    }

    async deleteAllRecord(): Promise<any> {
        return await this.useApiPost(DB.API_DELETE_ALL_RECORD, {});
    }

    async deleteAllData(): Promise<any> {
        return await this.useApiPost(DB.API_DELETE_ALL_DATA, {});
    }

    async deleteUser(): Promise<any> {
        return await this.useApiPost(DB.API_DELETE_USER, {});
    }

    getUserId: () => string | null = () => {
        return this.userDao.userData.id;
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
