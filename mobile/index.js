import { registerRootComponent } from "expo";
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  Alert,
  TextInput,
} from "react-native";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import * as Picker from "expo-document-picker";
import * as FS from "expo-file-system/legacy";
import { demos } from "./samples/catalog";
import { commons } from "./samples/commons";
const assets = [
  require("./samples/demo0.wav"),
  require("./samples/demo1.wav"),
  require("./samples/demo2.wav"),
  require("./samples/demo3.wav"),
  require("./samples/demo4.wav"),
];
const initial = demos.map((t, i) => ({ ...t, source: assets[i] }));
const root = FS.documentDirectory + "music/";
function Button({ label, on }) {
  return (
    <Pressable accessibilityRole="button" onPress={on} style={styles.button}>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}
function App() {
  const [tracks, update] = useState(initial),
    [index, select] = useState(0),
    [query, search] = useState(""),
    [busy, lock] = useState(false);
  const player = useAudioPlayer(initial[0].source);
  const status = useAudioPlayerStatus(player);
  const reload = async () => {
    const files = await FS.readDirectoryAsync(root);
    update([
      ...initial,
      ...files
        .filter((x) => !x.endsWith(".part"))
        .sort()
        .map((x) => ({
          title:
            x === "commons.ogg" ? commons.title : x.slice(x.indexOf("-") + 1),
          artist: x === "commons.ogg" ? commons.artist : "On this device",
          source: { uri: root + encodeURIComponent(x) },
        })),
    ]);
  };
  useEffect(() => {
    (async () => {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: "doNotMix",
      });
      if (!(await FS.getInfoAsync(root)).exists)
        await FS.makeDirectoryAsync(root, { intermediates: true });
      await reload();
    })().catch(() => Alert.alert("Could not initialize audio or storage"));
  }, []);
  function play(i) {
    const t = tracks[i];
    if (!t) return;
    if (index !== i) player.replace(t.source);
    select(i);
    player.setActiveForLockScreen(true, { title: t.title, artist: t.artist });
    player.play();
  }
  useEffect(() => {
    if (status.didJustFinish) play(index + 1);
  }, [status.didJustFinish]);
  async function store(remote) {
    if (busy) return;
    lock(true);
    const temp = root + Date.now() + ".part";
    try {
      let name;
      if (remote) {
        name = "commons.ogg";
        const r = await FS.downloadAsync(commons.url, temp, { md5: true });
        if (
          r.status !== 200 ||
          r.md5?.toLowerCase() !== "e111ad4c5b0812d7172866cc23847693"
        )
          throw Error();
      } else {
        const result = await Picker.getDocumentAsync({
          type: "audio/*",
          copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const file = result.assets[0];
        name = Date.now() + "-" + file.name.replace(/[^\p{L}\p{N} ._-]/gu, "_");
        await FS.copyAsync({ from: file.uri, to: temp });
      }
      await FS.moveAsync({ from: temp, to: root + encodeURIComponent(name) });
      await reload();
    } catch {
      Alert.alert("Could not save music. Check storage and connection.");
    } finally {
      lock(false);
      await FS.deleteAsync(temp, { idempotent: true });
    }
  }
  return (
    <View style={styles.page}>
      <Text style={styles.brand}>Timbra</Text>
      <TextInput
        value={query}
        onChangeText={search}
        accessibilityLabel="Search"
        placeholder="Search songs"
        placeholderTextColor="#ded7ff"
        style={styles.input}
      />
      <ScrollView>
        <Text style={styles.sub}>Five original demos and device copies</Text>
        {tracks.map(
          (t, i) =>
            (t.title + " " + t.artist)
              .toLowerCase()
              .includes(query.toLowerCase()) && (
              <Pressable
                accessibilityRole="button"
                key={i}
                onPress={() => play(i)}
                style={styles.row}
              >
                <Text
                  style={[styles.text, i === index && { color: "#ffba89" }]}
                >
                  {t.title}
                </Text>
                <Text style={styles.sub}>{t.artist}</Text>
              </Pressable>
            ),
        )}
        <Button label="Add my music" on={() => store(false)} />
        <Button
          label="Download Leechfoot · CC0 from Wikimedia"
          on={() => store(true)}
        />
        {busy && <Text style={styles.sub}>Saving…</Text>}
      </ScrollView>
      <Text style={styles.text}>
        {tracks[index]?.title} · {Math.floor(status.currentTime)} s
      </Text>
      {status.error && (
        <Text style={styles.sub}>Unavailable. Choose another track.</Text>
      )}
      <View style={styles.controls}>
        <Button label="Prev" on={() => play(index - 1)} />
        <Button
          label={status.playing ? "Pause" : "Play"}
          on={() => (status.playing ? player.pause() : play(index))}
        />
        <Button
          label="+10s"
          on={() =>
            player.seekTo(Math.min(status.duration, status.currentTime + 10))
          }
        />
        <Button label="Next" on={() => play(index + 1)} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingTop: 56,
    paddingBottom: 34,
    paddingHorizontal: 20,
    backgroundColor: "#18182e",
  },
  brand: { color: "white", fontSize: 33, fontWeight: "800" },
  row: { paddingVertical: 15, borderBottomWidth: 1, borderColor: "#39394c" },
  text: { color: "white", fontSize: 16, fontWeight: "600" },
  sub: { color: "#ddd5ef", marginTop: 4 },
  input: {
    padding: 14,
    backgroundColor: "#2a2940",
    marginVertical: 16,
    color: "white",
    borderRadius: 14,
  },
  button: {
    backgroundColor: "#6846ce",
    borderRadius: 16,
    padding: 13,
    marginVertical: 10,
  },
  controls: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
});
registerRootComponent(App);
