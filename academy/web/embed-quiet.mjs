// Stands in for the parts of the game that have no business on somebody else's page: accounts, counting, boards, the
// share window, medals and papers. The page builder points the game's own files here, so none of that gets loaded.
const nothing = () => {}, none = () => [];
export const ON = false;
export { nothing as account, nothing as began, nothing as boardDeed, nothing as ended, nothing as left, nothing as newBoard, nothing as notebook, nothing as offer, nothing as onBoard, nothing as poster, nothing as setCounting, nothing as share, nothing as shareResult, nothing as tell };
export { none as collect, none as gains, none as office, none as pickUp };
export const signedIn = () => false, sync = async () => {}, refile = (progress) => ({ progress });
