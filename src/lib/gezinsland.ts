// Het land dat bij het gezin is ingesteld (families.land), los gehouden zodat de sessie het kan doorgeven
// zonder grote modules (zoals de verhuisgids) mee te laden.
let land: string | null = null;
export const zetGezinsLand = (l: string | null | undefined) => { land = l ?? null; };
export const gezinsLand = () => land;
