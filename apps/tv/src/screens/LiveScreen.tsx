import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import type {Channel, TVProgram} from '@skyplay/plugin-sdk';
import {MetroIcon, MetroTile, theme} from '@skyplay/metro-ui';
import {Artwork} from '../components/Artwork';
import {Copy, EmptyState} from '../components/Primitives';
import {fr} from '../configuration/strings';
import {channelPrograms, guideCells, initialGuideTime, tvClock, TV_MINUTE, TV_WINDOW} from './tvGuideModel';

const channelWidth = 176;
const scheduleWidth = 1104 - channelWidth - 6;
type Selection = {channelKey: string; programId: string};

function GuideCommand({id, title, onPress}: {id: string; title: string; onPress: () => void}) {
  return <MetroTile id={id} label={title} variant="control" registerFocus onPress={onPress} style={styles.command}><Copy style={styles.commandText}>{title}</Copy></MetroTile>;
}

const GuideRow = React.memo(function GuideRowView({channel, programs, start, choose, activate}: {
  channel: Channel; programs: TVProgram[]; start: number;
  choose: (value: Selection) => void; activate: (value: Selection) => void;
}) {
  const cells = guideCells(programs, start);
  return <View style={styles.row}>
    <MetroTile id={`tv-guide-channel-${channel.key}`} variant="control" label={channel.name} onFocused={() => choose({channelKey: channel.key, programId: ''})} onPress={() => activate({channelKey: channel.key, programId: ''})} style={styles.channel}>
      <Copy style={styles.number}>{String(channel.number).padStart(2, '0')}</Copy>
      <Copy lines={1} style={styles.channelName}>{channel.name}</Copy>
    </MetroTile>
    <View style={styles.schedule}>
      {cells.map((cell, index) => {
        const selected = {channelKey: channel.key, programId: cell.program.id};
        return <MetroTile key={cell.program.id} id={index === 0 ? channel.key : `${channel.key}/program/${cell.program.id}`}
          variant="control" label={`${channel.name}, ${cell.program.title}, ${tvClock(cell.program.startsAt)} — ${tvClock(cell.program.endsAt)}`}
          onFocused={() => choose(selected)} onPress={() => activate(selected)}
          style={[styles.program, {left: cell.offset * scheduleWidth, width: Math.max(1, cell.span * scheduleWidth - 3)}]}>
          <Copy lines={1} style={styles.programTitle}>{cell.program.title}</Copy>
          <Copy lines={1} style={styles.programTime}>{tvClock(cell.program.startsAt)} — {tvClock(cell.program.endsAt)}</Copy>
        </MetroTile>;
      })}
      {!cells.length && <View style={styles.noProgram}><Copy style={styles.muted}>{fr.tvNoProgram}</Copy></View>}
    </View>
  </View>;
});

export function LiveScreen({channels, guide, extensions, onGuide, onPlay, onMore, onVisibleChannels, initialChannelKey, active = true, immersive = false}: {
  channels: Channel[]; guide: boolean; extensions: () => void; onGuide?: () => void; onPlay?: (key: string) => void; onMore?: () => void; onVisibleChannels?: (ids: string[]) => void; initialChannelKey?: string; active?: boolean; immersive?: boolean;
}) {
  const [now, setNow] = useState(Date.now);
  const [offset, setOffset] = useState(0);
  const [selection, setSelection] = useState<Selection>();
  const [notice, setNotice] = useState('');
  useEffect(() => {if (!active) return; setNow(Date.now()); const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer);}, [active]);
  const start = initialGuideTime(channels, now) + offset * TV_MINUTE;
  const schedules = useMemo(() => channels.map(channel => ({channel, programs: channelPrograms(channel, now)})), [channels, now]);
  const visibilityCallback = useRef(onVisibleChannels); visibilityCallback.current = onVisibleChannels;
  const viewability = useRef(({viewableItems}: {viewableItems: {item: {channel: Channel}}[]}) => visibilityCallback.current?.(viewableItems.map(value => value.item.channel.id))).current;
  const chosen = schedules.find(row => row.channel.key === selection?.channelKey) ?? schedules.find(row => row.channel.key === initialChannelKey) ?? schedules[0];
  const program = chosen?.programs.find(value => value.id === selection?.programId) ?? chosen?.programs.find(value => value.startsAt <= now && value.endsAt > now) ?? chosen?.programs[0];
  const choose = useCallback((value: Selection) => {setSelection(value); setNotice('');}, []);
  const activate = useCallback((value: Selection) => {
    setSelection(value);
    if (!onPlay) {setNotice(fr.tvStreamError); return;}
    const selected = schedules.find(row => row.channel.key === value.channelKey)?.programs.find(entry => entry.id === value.programId);
    if (!value.programId || (selected && selected.startsAt <= now && selected.endsAt > now)) {setNotice(''); onPlay(value.channelKey);}
    else setNotice(fr.tvLiveOnly);
  }, [onPlay, schedules, now]);
  const progress = program ? Math.max(0, Math.min(1, (now - program.startsAt) / (program.endsAt - program.startsAt))) : 0;
  const nowPosition = (now - start) / TV_WINDOW;
  if (!channels.length) return <EmptyState title={fr.tvEmptyTitle} description={fr.tvEmptyHelp} action={extensions} />;
  return <View testID="tv-guide" style={styles.page}>
    <View style={styles.overview}>
      <View style={styles.preview}>
        {chosen && <Artwork kind={chosen.channel.artwork} />}
        <View style={styles.previewShade}><MetroIcon name="tv" size={32} /><Copy style={styles.previewLabel}>{fr.tvPreview}</Copy></View>
      </View>
      <View style={[styles.details, immersive && styles.detailsOverVideo]} testID="tv-program-details">
        <Copy style={styles.eyebrow}>{chosen?.channel.name}</Copy>
        <Copy lines={1} style={styles.title}>{program?.title ?? fr.tvNoProgram}</Copy>
        <Copy style={styles.meta}>{program ? `${tvClock(program.startsAt)} — ${tvClock(program.endsAt)}${program.category ? ` · ${program.category}` : ''}` : ''}</Copy>
        <Copy lines={2} style={styles.description}>{notice || program?.description || fr.tvGuideEmpty}</Copy>
        {program && program.startsAt <= now && program.endsAt > now && <View style={styles.progress}><View style={[styles.progressValue, {width: `${progress * 100}%`}]} /></View>}
      </View>
    </View>
    <View style={styles.toolbar}>
      <Copy style={styles.heading}>{fr.tvGuideTitle}</Copy>
      <View style={styles.controls}>
        <GuideCommand id="tv-earlier" title={fr.tvEarlier} onPress={() => {setOffset(value => Math.max(-180, value - 90)); setNotice('');}} />
        <GuideCommand id="tv-now" title={fr.tvNow} onPress={() => {setOffset(0); setSelection(undefined); setNotice('');}} />
        <GuideCommand id="tv-later" title={fr.tvLater} onPress={() => {setOffset(value => Math.min(540, value + 90)); setNotice('');}} />
        {!guide && onGuide && <GuideCommand id="live-guide" title={fr.tvFullGuide} onPress={onGuide} />}
      </View>
    </View>
    <View style={styles.timeline}>
      <Copy style={styles.date}>{new Date(start).toLocaleDateString('fr-FR', {weekday: 'short', day: 'numeric', month: 'short'})}</Copy>
      <View style={styles.hours}>{Array.from({length: 6}, (_, index) => <Copy key={index} style={styles.hour}>{tvClock(start + index * 30 * TV_MINUTE)}</Copy>)}</View>
    </View>
    <View style={[styles.grid, {height: guide && !onPlay ? 300 : 210}]}>
      <FlatList data={schedules} keyExtractor={row => row.channel.key} initialNumToRender={6} maxToRenderPerBatch={6} windowSize={3}
        onViewableItemsChanged={viewability} onEndReached={onMore} onEndReachedThreshold={0.8}
        getItemLayout={(_, index) => ({index, length: 62, offset: index * 62})}
        showsVerticalScrollIndicator={false} contentContainerStyle={styles.rows}
        renderItem={({item}) => <GuideRow {...item} start={start} choose={choose} activate={activate} />} />
      {nowPosition >= 0 && nowPosition <= 1 && <View pointerEvents="none" style={[styles.nowLine, {left: channelWidth + 6 + nowPosition * scheduleWidth}]} />}
    </View>
    <Copy style={styles.hint}>{onPlay ? fr.tvGuidePlayHint : fr.tvGuideHint}</Copy>
  </View>;
}

const styles = StyleSheet.create({
  page: {width: 1104, alignSelf: 'center'}, overview: {height: 142, flexDirection: 'row', gap: 24, marginBottom: 8},
  preview: {width: 252, height: 142, overflow: 'hidden', backgroundColor: theme.colors.videoSurface},
  previewShade: {position: 'absolute', bottom: 0, left: 0, right: 0, height: 38, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, backgroundColor: theme.colors.videoSurface},
  previewLabel: {fontSize: 13, color: theme.colors.muted}, details: {flex: 1, justifyContent: 'center', gap: 5},
  detailsOverVideo: {paddingHorizontal: 16, paddingVertical: 8, backgroundColor: theme.colors.videoSurface},
  eyebrow: {fontSize: 13, color: theme.colors.dim}, title: {fontSize: 32, fontWeight: '300'}, meta: {fontSize: 14, color: theme.colors.muted},
  description: {fontSize: 15, lineHeight: 21, color: theme.colors.muted}, progress: {height: 2, marginTop: 6, backgroundColor: theme.colors.line}, progressValue: {height: 2, backgroundColor: theme.colors.accent},
  toolbar: {height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}, heading: {fontSize: 25, fontWeight: '300'}, controls: {flexDirection: 'row', gap: 5},
  command: {height: 34, minWidth: 100, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.surface}, commandText: {fontSize: 14},
  timeline: {height: 30, flexDirection: 'row', alignItems: 'center', gap: 6}, date: {width: channelWidth, fontSize: 13, color: theme.colors.dim},
  hours: {width: scheduleWidth, flexDirection: 'row'}, hour: {width: scheduleWidth / 6, fontSize: 14, color: theme.colors.muted},
  grid: {position: 'relative'}, rows: {gap: 4, paddingBottom: 4}, row: {height: 58, flexDirection: 'row', gap: 6},
  channel: {width: channelWidth, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.surface},
  number: {fontSize: 22, fontWeight: '300', color: theme.colors.accent}, channelName: {fontSize: 17, flex: 1}, schedule: {width: scheduleWidth, height: 58, position: 'relative'},
  program: {position: 'absolute', top: 0, height: 58, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: theme.colors.surface}, programTitle: {fontSize: 17}, programTime: {fontSize: 11, color: theme.colors.muted, marginTop: 3},
  noProgram: {flex: 1, justifyContent: 'center', paddingHorizontal: 12, backgroundColor: theme.colors.surface}, muted: {color: theme.colors.dim, fontSize: 14},
  nowLine: {position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: theme.colors.accent}, hint: {fontSize: 12, color: theme.colors.dim, marginTop: 7},
});
