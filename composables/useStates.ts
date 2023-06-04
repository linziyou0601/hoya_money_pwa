import { User } from "firebase/auth";

export default function () {
    return {
        useFirebaseUser: () => useState<User | null>("firebaseUser", () => null)
    }
}