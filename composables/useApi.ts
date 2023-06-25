import ApiData from "~/models/api_data";

export default function () {
    const config = useRuntimeConfig();
    const { useFirebaseUser } = useStates();
    const firebaseUser = useFirebaseUser();

    const mockData = {
        message: null,
        data: [],
    }

    const handleResult: (data: any, error: any) => any = (data, error) => {
        if (!error.value) {
            const apiData = data.value as ApiData;
            if (apiData.code === 200) {
                return {
                    message: null,
                    data: apiData.data,
                };
            } else {
                console.log(apiData.message)
                return {
                    message: apiData.message,
                }
            }
        } else {
            console.log(error.value.message)
            return {
                message: error.value.message,
            }
        }
    }

    const useApiPost: (url: string, payload: any) => Promise<any> = async (url, payload) => {
        const { data, error } = await useFetch(`${config.public.API_BASE}${url}`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${await firebaseUser.value?.getIdToken()}`,
            },
            body: {
                ...payload,
                user_id: firebaseUser.value?.uid
            }
        });
        return handleResult(data, error)
    }

    const useExRate: () => Promise<number> = async () => {
        const result = await useApiPost("/getExRate", {});
        if (!result.message) {
            return result.data;
        } else {
            return {}
        }
    }

    return {
        useApiPost,
        useExRate
    }
}
