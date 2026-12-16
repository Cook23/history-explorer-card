// The card's entities, as persisted (pconfig.entities): which entity is shown, in which
// group of linked graphs, in which order, with its own options (type, lineMode, color,
// hidden, interval, graphKey, graphIndex...). Every change to that list goes through here,
// so the rules that keep it consistent live in one place:
//   - a curve appears once — a curve is a series (an entity's state, or one of its
//     attributes) and, for a second curve of the same series in another graph, its copy
//     number (copy: 1, 2…): its key (keyOf);
//   - the entries of one group are always contiguous (a group is shown as one solid block
//     of one or more linked graphs), and the list's order is the display order between
//     groups — within a group, graphIndex orders the graphs;
//   - dynamic groups (added from the UI) have ids >= 1000, YAML ones below.
// Besides the options, the card keeps on an entry: colorSet (its color comes from the
// configuration — kept even when another curve of its graph has it), paletteColor (the
// palette's color drawn where its color — an entity's, thresholds — gives none), both saved
// so they stay the same after a reload; and unsavedFrom (where it was before a move that
// isn't saved — see savedList), never saved.
// Pure data: it knows nothing about graphs, charts, the DOM or Home Assistant. The graphs
// on screen are built from it by the card.

import { insertAll, maxOf } from "./history-arrays.js";

// An entry is a plain string or an object with an .entity field
export function entityIdOf(e)
{
    return typeof e === 'string' ? e : e.entity;
}

const isObj = e => typeof e === 'object' && e !== null;

// Is entry e in the group the YAML declares it in (yaml: the YAML's entries, as it declares
// them)? true: there — within it, in one graph or several, the graphs of a group being only
// how it's shown; false: moved to another group, an orphan of its YAML; null: not one of the
// YAML's curves (added from the card)
export function inYamlGroup(e, yaml)
{
    const y = isObj(e) ? yaml.find(y => keyOf(y) === keyOf(e)) : undefined;
    return y ? y.groupId === e.groupId : null;
}

// An entry's placement among the graphs: its group, its graph in the group, the graph's place,
// the YAML graph whose options its graph takes (graphId — see CardConfig.resolveOption)
export const PLACEMENT_FIELDS = ['groupId', 'graphKey', 'graphIndex', 'graphId'];

// The sub-graph key of YAML graph graphId in its group (group:) — the same at every load,
// never one of newGraphKey's
export function yamlGraphKey(graphId)
{
    return 'y' + graphId;
}

// The key of an entry's curve: its series id, then '#' and its copy number for a second
// (third…) curve of that series — the series id alone for the first, as before copies
// existed. Kept by the curve whichever graph it moves to.
export function keyOf(e)
{
    return isObj(e) && e.copy ? e.entity + '#' + e.copy : entityIdOf(e);
}

export class EntityStore
{
    // owner: the object whose .entities is the persisted list (the card's pconfig) — read
    // live, since loading a saved state replaces the whole list
    constructor(owner)
    {
        this.owner = owner;
        this.nextGroupId = 1000;
    }

    get list() { return this.owner.entities; }
    set list(v) { this.owner.entities = v; }

    // ── Lookups ──

    // (by a curve's key — see keyOf)
    indexOf(key) { return this.list.findIndex(e => keyOf(e) === key); }
    find(key) { return this.list.find(e => keyOf(e) === key); }
    has(key) { return this.indexOf(key) >= 0; }

    // The curves of series id, whichever their copy
    curvesOf(id) { return this.list.filter(e => entityIdOf(e) === id); }

    // The copy number of a new curve of series id: the first one free (0: none shown)
    newCopy(id)
    {
        const used = new Set(this.curvesOf(id).map(e => ( isObj(e) && e.copy ) || 0));
        let n = 0;
        while( used.has(n) ) n++;
        return n;
    }

    // A curve's entry (by its key) within one group
    inGroup(key, groupId) { return this.list.find(e => isObj(e) && keyOf(e) === key && e.groupId === groupId); }

    groupSize(groupId) { return this.list.filter(e => isObj(e) && e.groupId === groupId).length; }

    statics() { return this.list.filter(e => e.isStatic); }

    // A new dynamic group id
    newGroupId() { return this.nextGroupId++; }

    // Where an entry is now: its group, its graph in that group, and the entries before it
    // in the list (its place in the display order) — see unsavedFrom
    placementOf(entry)
    {
        const i = this.list.indexOf(entry);
        return { ...Object.fromEntries(PLACEMENT_FIELDS.map(k => [k, entry[k]])), preceding: this.list.slice(0, i).map(keyOf) };
    }

    // The list as it is saved: an entry moved where its placement isn't saved (its
    // unsavedFrom: the placementOf it had before) is saved at that placement — right after
    // the nearest entry before it still in its group, else first of its group, else right
    // after the nearest entry before it still in the list, else first
    savedList()
    {
        const out = this.list.filter(e => !e?.unsavedFrom);
        for( const e of this.list.filter(e => e?.unsavedFrom) ) {
            const { unsavedFrom: u, ...saved } = e;
            for( const k of PLACEMENT_FIELDS ) {
                if( u[k] === undefined ) delete saved[k]; else saved[k] = u[k];
            }
            const inGroup = k => isObj(out[k]) && out[k].groupId === u.groupId;
            const after = test => {
                for( let j = u.preceding.length - 1; j >= 0; j-- ) {
                    const k = out.findIndex(x => keyOf(x) === u.preceding[j]);
                    if( k >= 0 && test(k) ) return k + 1;
                }
                return -1;
            };
            let i = after(inGroup);
            if( i < 0 ) i = out.findIndex((x, k) => inGroup(k));
            if( i < 0 ) i = after(() => true);
            out.splice(Math.max(i, 0), 0, saved);
        }
        return out;
    }

    // ── Changes ──

    // Registers an entry (once)
    add(entry)
    {
        if( !this.list.includes(entry) ) this.list.push(entry);
        return entry;
    }

    // Removes an entry (dynamicOnly: never a YAML one); returns it
    remove(entry, dynamicOnly = false)
    {
        const i = this.list.indexOf(entry);
        return i >= 0 && !(dynamicOnly && entry.isStatic) ? this.list.splice(i, 1)[0] : undefined;
    }

    // Which sub-graph of its group an entry is shown in (undefined: the group's main graph)
    // — the property removed rather than set to undefined, so that the saved entry and the
    // YAML-change mirror stay clean
    setGraphKey(entry, key)
    {
        if( key === undefined ) delete entry.graphKey;
        else entry.graphKey = key;
    }

    // The YAML graph whose options an entry's graph takes (undefined: none — a graph added
    // from the UI) — the property removed rather than set to undefined, as setGraphKey's
    setGraphId(entry, id)
    {
        if( id === undefined ) delete entry.graphId;
        else entry.graphId = id;
    }

    // An entry put in the graph `from` (an entry) is in: its sub-graph (setGraphKey) and its
    // options' graph (setGraphId)
    setGraphOf(entry, from)
    {
        this.setGraphKey(entry, from?.graphKey);
        this.setGraphId(entry, from?.graphId);
    }

    // A new sub-graph identifier within a group (see setGraphKey). Random rather than a
    // counter: it's saved, and must never collide with one restored from storage.
    newGraphKey()
    {
        return 'k' + Math.random().toString(36).slice(2, 10);
    }

    // The list started over with these entries only (a card showing just them, never saved:
    // the info panel)
    reset(entries)
    {
        this.list = [...entries];
    }

    // Removes the entities added from the UI — those of group groupId only (undefined: every
    // one) —, keeps the YAML ones
    removeDynamic(groupId = undefined)
    {
        this.list = this.list.filter(e => ( isObj(e) && e.isStatic ) || ( groupId !== undefined && e?.groupId !== groupId ));
    }

    // Fields taken off an entry (what the levels then give it again, at its place)
    withoutFields(entry, fields)
    {
        if( isObj(entry) ) for( const f of fields ) delete entry[f];
    }

    // The YAML's curves away from their YAML group (yaml: the YAML's entries, as it declares
    // them): moved to another group — orphans of their YAML. Within their group, split into
    // several graphs or not, they aren't: the graphs of a group are only how it's shown
    awayFromYaml(yaml)
    {
        return this.list.filter(e => isObj(e) && e.isStatic && inYamlGroup(e, yaml) === false);
    }

    // Entries (the YAML's, as it declares them — yaml: all of them, in its order) put back at
    // their YAML places, each replacing the curve of its key wherever it is: in its group,
    // right after the nearest curve before it in the YAML still in that group, else first of
    // its group, else (its group empty) right after the group of the nearest curve before it
    // in the YAML still in the list, else first
    backToYaml(entries, yaml)
    {
        const keys = new Set(entries.map(keyOf));
        this.list = this.list.filter(e => !keys.has(keyOf(e)));
        const order = e => yaml.findIndex(y => keyOf(y) === keyOf(e));
        for( const entry of [...entries].sort((a, b) => order(a) - order(b)) ) {
            const before = yaml.slice(0, Math.max(0, order(entry))).map(keyOf).reverse();
            const after = test => {
                for( const k of before ) { const i = this.list.findIndex(e => keyOf(e) === k); if( i >= 0 && test(this.list[i]) ) return i; }
                return -1;
            };
            const inGroup = e => isObj(e) && e.groupId === entry.groupId;
            let i = after(inGroup);
            if( i >= 0 ) i++;
            else i = this.list.findIndex(inGroup);
            if( i < 0 ) {
                const k = after(() => true);
                i = k < 0 ? 0 : k + 1;
                const g = isObj(this.list[k]) ? this.list[k].groupId : undefined;
                while( k >= 0 && g !== undefined && i < this.list.length && isObj(this.list[i]) && this.list[i].groupId === g ) i++;
            }
            this.list.splice(i, 0, entry);
            // (in the graph of its group the YAML puts it in, at that graph's place — graphIndex —
            // as the curves already there have it: the one before it, else the one after it)
            const same = e => e !== entry && isObj(e) && e.groupId === entry.groupId && e.graphId === entry.graphId;
            const near = this.list.slice(0, i).reverse().find(same) ?? this.list.slice(i + 1).find(same);
            if( near?.graphIndex !== undefined ) entry.graphIndex = near.graphIndex;
        }
    }

    // A curve's entry, by its key, as an object (a string entry is converted in place)
    entry(key)
    {
        const i = this.indexOf(key);
        if( i < 0 ) return undefined;
        if( !isObj(this.list[i]) ) this.list[i] = { entity: this.list[i] };
        return this.list[i];
    }

    // Makes every group contiguous again, groups in order of first appearance
    regroup()
    {
        const groups = new Map();
        for( const e of this.list ) {
            const key = (isObj(e) ? e.groupId : undefined) ?? Symbol();
            if( !groups.has(key) ) groups.set(key, []);
            groups.get(key).push(e);
        }
        this.list = [...groups.values()].flat();
    }

    // Moves an entry into group groupId, at the end of that group's block (at the end of the
    // list if the group has no other entry)
    moveToGroup(entry, groupId)
    {
        const i = this.list.indexOf(entry);
        if( i < 0 ) return;
        this.list.splice(i, 1);
        entry.groupId = groupId;
        let last = -1;
        this.list.forEach((e, k) => { if( isObj(e) && e.groupId === groupId ) last = k; });
        if( last >= 0 ) this.list.splice(last + 1, 0, entry); else this.list.push(entry);
    }

    // The entities of one graph of group groupId, in a new order (entities: objects with
    // .entity, .copy, .color, .fill — the graph's, in their new order). Only those entries
    // move, at the place of the first of them: a group can hold several graphs (a type
    // change keeps the group, to allow combining again later).
    setGraphOrder(groupId, entities)
    {
        const keys = new Set(entities.map(keyOf));
        const mine = e => isObj(e) && e.groupId === groupId && keys.has(keyOf(e));
        const entries = this.list.filter(mine);
        const first = this.list.findIndex(mine);
        const rest = this.list.filter(e => !mine(e));
        const ordered = entities.map(en => entries.find(e => keyOf(e) === keyOf(en)) || { entity: en.entity, copy: en.copy, groupId, color: en.color, fill: en.fill });
        insertAll(rest, first < 0 ? rest.length : first, ordered);
        this.list = rest;
    }

    // The entries of group groupId in the order they're shown in (shownKeys: their keys,
    // graph by graph down the block, then legend order), at the group's current place. That
    // order is what carries the layout of a block of linked graphs across reloads and devices.
    syncGroupOrder(groupId, shownKeys)
    {
        if( groupId === null || groupId === undefined ) return;
        const mine = e => isObj(e) && e.groupId === groupId;
        const first = this.list.findIndex(mine);
        if( first < 0 ) return;
        const rank = e => { const i = shownKeys.indexOf(keyOf(e)); return i < 0 ? Infinity : i; };
        const entries = this.list.filter(mine).sort((a, b) => rank(a) - rank(b));
        const rest = this.list.filter(e => !mine(e));
        rest.splice(Math.min(first, rest.length), 0, ...entries);
        this.list = rest;
    }

    // Moves the entries movedKeys (their keys) right before (before) or after the entries
    // targetKeys — a graph (or a whole block) moved above or below another one
    moveBefore(movedKeys, targetKeys, before)
    {
        const moving = e => isObj(e) && movedKeys.has(keyOf(e));
        const moved = this.list.filter(moving);
        const rest = this.list.filter(e => !moving(e));
        let at;
        if( before ) {
            at = rest.findIndex(e => isObj(e) && targetKeys.has(keyOf(e)));
        } else {
            let last = -1;
            rest.forEach((e, k) => { if( isObj(e) && targetKeys.has(keyOf(e)) ) last = k; });
            at = last < 0 ? rest.length : last + 1;
        }
        insertAll(rest, at < 0 ? rest.length : at, moved);
        this.list = rest;
    }

    // Repairs the group ids of a loaded list (older versions' bugs: repairedGroupIds), then
    // sets nextGroupId
    normalizeGroupIds(typeOf)
    {
        this.list = repairedGroupIds(this.list, typeOf);
        this.setNextGroupId();
    }

    // The next free dynamic group id: above every id in use, 1000 at least
    setNextGroupId()
    {
        this.nextGroupId = Math.max(1000, Math.max(0, maxOf(this.list.map(e => e.groupId ?? 0))) + 1);
    }
}

// A list of entries as it was saved, its group ids left wrong by older versions repaired —
// one saved list at a time, as it was read (a device's own, Home Assistant's, this device's
// image of Home Assistant's), never a merge of them: there, an entry's group comes from one
// source and its graphIndex from another, and two graphs of one type in a dynamic group —
// what the third repair takes for the old bug — are only a regroup made elsewhere.
// typeOf(entry): the entry's type (to tell two graphs of one group apart). → the list
// repaired (a new one when anything was)
export function repairedGroupIds(list, typeOf)
{
    const dyn = e => !e.isStatic;
    const grouped = e => e.groupId !== null && e.groupId !== undefined;

    // Dynamic groups used ids below 1000, which could collide with the YAML ones
    // (assigned 0, 1, 2... in order): moved to id + 1000. (null is "no group", not
    // group 0 — null < 1000 is true in JS, so it's excluded explicitly.)
    if( list.some(e => dyn(e) && grouped(e) && e.groupId < 1000) )
        list = list.map(e => ( dyn(e) && grouped(e) && e.groupId < 1000 ) ? { ...e, groupId: e.groupId + 1000 } : e);

    const next = () => Math.max(1000, maxOf(list.map(e => e.groupId ?? 0))) + 1;

    // Dynamic entities without a group (left by a duplicate-entry bug fixed in 1.1.43):
    // one new group per graph, graphs told apart by their saved graphIndex
    if( list.some(e => dyn(e) && !grouped(e)) ) {
        let n = next();
        const byIndex = new Map();
        list = list.map(e => {
            if( !dyn(e) || grouped(e) ) return e;
            const k = e.graphIndex ?? Symbol();
            if( !byIndex.has(k) ) byIndex.set(k, n++);
            return { ...e, groupId: byIndex.get(k) };
        });
    }

    // The old renumbering also caught null (fixed in 1.1.43), putting every ungrouped
    // dynamic entity into one group 1000, each graph linked to the next. Its signature:
    // one dynamic group with two graphs (told apart by graphIndex) of the same type, neither
    // a sub-graph of its own (graphKey) — impossible otherwise in a saved list: same-type
    // graphs of a dynamic group combine, but for those linked from the card, each its graphKey
    // but the group's main graph.
    // Such a group is split back into one group per graph.
    const groups = new Map();
    for( const e of list ) {
        if( !dyn(e) || !grouped(e) || e.graphKey !== undefined ) continue;
        if( !groups.has(e.groupId) ) groups.set(e.groupId, new Map());
        const graphs = groups.get(e.groupId);
        const k = e.graphIndex ?? Symbol();
        if( !graphs.has(k) ) graphs.set(k, typeOf(e));
    }
    let n = next();
    for( const [groupId, graphs] of groups ) {
        const types = [...graphs.values()];
        if( new Set(types).size === types.length ) continue;
        const ids = new Map([...graphs.keys()].map(k => [k, n++]));
        list = list.map(e => ( dyn(e) && e.groupId === groupId && ids.has(e.graphIndex) ) ? { ...e, groupId: ids.get(e.graphIndex) } : e);
    }

    return list;
}
