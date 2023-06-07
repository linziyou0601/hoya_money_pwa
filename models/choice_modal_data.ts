import ChoiceItem from './choice_item';

export default class ChoiceModalData {
    icon: string[] = [];
    title?: string;
    items: ChoiceItem[] = [];
    searches: string = '';
    showSearch: boolean = true;

    onItemSelected: (item: ChoiceItem) => void = (_) => {};
    onModalClose: () => void = () => {};

    filteredItems: () => ChoiceItem[] = () => {
        // searches為空字串時，不進行搜尋
        if (this.searches === '' )
            return this.items;
        
        // 將searches字串以空白分隔，並轉為小寫
        // 搜尋items中的text及value，任一個有符合所有搜尋字串，即回傳true
        const searchList = this.searches.split(' ').map((search) => search.toLowerCase());
        return this.items.filter((item) => 
            [item.text?.toLowerCase() ?? '', item.value?.toLowerCase() ?? ''].some((value) => searchList.every((search) => value.includes(search)))
        );
    }
}