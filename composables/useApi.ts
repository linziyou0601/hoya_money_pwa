import ApiData from "~/models/api_data";

export default function () {
    const config = useRuntimeConfig();
    const { useFirebaseUser } = useStates();
    const firebaseUser = useFirebaseUser();

    const mockData = {
        message: null,
        data: [],
    }

    const useApiPost: (url: string, payload: any) => Promise<any> = async (url, payload) => {
        try {
            const data = await $fetch(`${config.public.API_BASE}${url}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${await firebaseUser.value?.getIdToken()}`,
                },
                body: {
                    ...payload,
                    user_id: firebaseUser.value?.uid
                },
            }) as ApiData;
            if (data.code === 200) {
                return {
                    message: null,
                    data: data.data,
                };
            } else {
                console.log(data.message)
                return {
                    message: data.message,
                }
            }
        } catch (error: any) {
            console.log(error)
            return {
                message: error?.message,
            }
        }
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
