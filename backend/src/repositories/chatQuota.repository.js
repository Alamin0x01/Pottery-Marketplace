export function createChatQuota(db) {
  return {
    reserve() {
      const day = new Date().toISOString().slice(0, 10);
      const ref = db.collection('gemini_usage').doc('chat-' + day);
      return db.runTransaction(async (tx) => {
        const count = (await tx.get(ref)).get('calls') ?? 0;
        if (count >= 30) return false;
        tx.set(ref, { calls: count + 1 });
        return true;
      });
    },
  };
}
