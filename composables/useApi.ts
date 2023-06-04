import { e } from "ofetch/dist/error-04138797";
import { ApiData } from "~/types/api_data";

export default function () {
    const config = useRuntimeConfig();
    const { useFirebaseUser } = useStates();
    const firebaseUser = useFirebaseUser();

    const mockData = {
        message: null,
        data: [],
    }

    const handleResult = (data: any, error: any) => {
        if (!error.value) {
            const apiData = data.value as ApiData;
            if (apiData.code === 200) {
                return {
                    message: null,
                    data: apiData.data,
                };
            } else {
                return {
                    message: apiData.message,
                }
            }
        } else {
            return {
                message: error.value.message,
            }
        }
    }

    const useApiPost = async (url: string, payload: any): Promise<any> => {
        return mockData;
        const { data, error } = await useFetch(`${config.public.API_BASE}${url}`, {
            method: "POST",
            body: {
                ...payload,
                user_id: firebaseUser.value?.uid
            }
        });
        return handleResult(data, error)
    }

    return {
        useApiPost
    }
}