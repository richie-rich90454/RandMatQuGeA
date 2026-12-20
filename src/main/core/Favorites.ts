/**
 * @file The star state the topic grid reads, kept beside the settings document.
 * @description Settings owns the persisted favorites list. The topic grid needs
 * a synchronous answer during every render, and importing the settings module
 * from the grid would drag the whole settings layer into the entry path, so the
 * current list is mirrored here and updated when settings load or change.
 */
let favorites: string[]=[];
/**
 * Replaces the mirrored list with the settings document's clean list.
 *
 * @param ids - The starred topic ids.
 */
export function setFavoriteIds(ids: string[]): void{
    favorites=Array.isArray(ids)?ids.filter(id=>typeof id==="string"&&id.length>0):[];
}
/**
 * Reports whether a topic is starred.
 *
 * @param topicId - The topic to test.
 * @returns True when the topic is in the mirrored list.
 */
export function isFavoriteId(topicId: string): boolean{
    return favorites.indexOf(topicId)>=0;
}
/**
 * Reports a copy of the starred topic ids.
 *
 * @returns The starred topic ids in the order Settings stores them.
 */
export function favoriteIds(): string[]{
    return favorites.slice();
}
