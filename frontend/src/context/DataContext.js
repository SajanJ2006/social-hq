import { createContext, useContext } from "react";
const DataContext = createContext(null)

function useData() {
    return useContext(DataContext)
}

export { DataContext, useData}