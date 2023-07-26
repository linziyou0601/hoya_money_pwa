export default class CachedDao {
    cacheRateMap = reactive<{ [key: string]: any }>({});
    dbMetaMap = reactive<{ [key: string]: any }>({});

    putExRateData: (exRate: { [key: string]: any }) => void = (exRate) => {
        // 計算cacheRateMap
        for (let key in this.cacheRateMap) {
            delete this.cacheRateMap[key];
        }
        Object.assign(this.cacheRateMap, exRate);
    }

    putDbMeta: (dbMeta: { [key: string]: any }) => void = (dbMeta) => {
        // 計算dbMetaMap
        for (let key in this.dbMetaMap) {
            delete this.dbMetaMap[key];
        }
        Object.assign(this.dbMetaMap, dbMeta);
    }
}