import ApiData from "~/models/api_data";

export default function () {
    const config = useRuntimeConfig();
    const { useFirebaseUser } = useStates();
    const firebaseUser = useFirebaseUser();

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

    return {
        useApiPost
    }
}
