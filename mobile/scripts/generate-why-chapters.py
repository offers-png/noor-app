import sys, json
tanzil, out = sys.argv[1], sys.argv[2]
L = {}
for l in open(tanzil, encoding='utf8'):
    p = l.rstrip('\n').split('|')
    if len(p) == 3: L[f"{p[0]}:{p[1]}"] = p[2]
def ex(key, a=0, b=None):
    w = L[key].split(' ')
    if key.endswith(':1') and key != '1:1':  # Tanzil puts the basmala before ayah 1; it is not part of the ayah's words here
        w = w[4:]
    return ' '.join(w[a:(len(w) if b is None else b + 1)])
def ayah(key, meaning, a=0, b=None, minAge=None, title=None):
    whole = ex(key, a, b) == ex(key)
    d = {'kind': 'ayah', 'key': key, 'arabic': ex(key, a, b), 'meaning': meaning, 'reference': f"Qur'an {key}" + ('' if whole else ' (part of the ayah)')}
    if minAge: d['minAge'] = minAge
    if title: d['title'] = title
    return d
def text(title, body, minAge=None, kind='explain'):
    d = {'kind': kind, 'title': title, 'body': body}
    if minAge: d['minAge'] = minAge
    return d
def q(prompt, correct, wrong, ref):
    return {'prompt': prompt, 'correct': correct, 'wrong': wrong, 'reference': ref}

chapters = [
 {'id': 'why-maker', 'emoji': '🌍', 'title': 'Who made me, and why am I here?', 'question': 'Who made the sky, the sea, the animals… and me?',
  'cards': [
   text('Everything has a maker', 'A drawing has someone who drew it. A house has someone who built it. The sky, the sea, every animal and you were made too. Muslims believe the Maker of everything is Allah, the One God.'),
   ayah('112:1', 'Say: He is Allah, the One.', title='Surah Al-Ikhlas'),
   ayah('112:2', 'Allah needs nothing, and everything needs Him.'),
   ayah('112:3', 'He has no children, and He was not born.'),
   ayah('112:4', 'There is nothing like Him at all.'),
   text('Why am I here?', 'Allah tells us why He made us: to worship Him. Worship is not only praying. Being honest, helping your family and being kind are worship too, when you do them for Allah.'),
   ayah('51:56', 'Allah says: I created jinn and people only so that they would worship Me.'),
   text('What does “Islam” mean?', 'Islam means giving yourself to Allah: trusting Him and following what He asks. A Muslim is a person who does that.'),
   text('Think about it', 'Name three things Allah made that you saw today.', kind='activity'),
  ],
  'quiz': [q('Who made everything?', 'Allah, the One God', ['Nobody', 'The sun'], "Qur'an 112:1"),
           q('Which surah tells us Allah is One?', 'Surah Al-Ikhlas', ['Surah Al-Fil', 'Surah Al-Kawthar'], "Qur'an 112"),
           q('Why did Allah create us?', 'To worship Him', ['To be bored', 'For no reason'], "Qur'an 51:56")]},
 {'id': 'why-prophets', 'emoji': '📜', 'title': 'Why did Allah send prophets?', 'question': 'How do people know what Allah wants?',
  'cards': [
   text('Allah chose messengers from among people', 'People cannot see Allah, so He chose prophets and messengers to bring His message. They were honest, kind people who told everyone what Allah had revealed to them.'),
   ayah('16:36', 'Allah sent a messenger to every nation with the message: worship Allah and keep away from false gods.', 0, 9),
   ayah('21:25', 'Every messenger before Muhammad ﷺ was told the same thing: there is no god except Allah, so worship Him.'),
   text('One message, many messengers', 'Nuh, Ibrahim, Musa, ‘Isa and Muhammad ﷺ lived in different places and times, but they all taught the same main message: Allah is One, so worship only Him.'),
   text('Think about it', 'If every prophet brought the same message, what was it? Say it in your own words.', kind='activity'),
  ],
  'quiz': [q('Why did Allah send prophets?', 'To teach people His message', ['To build castles', 'To become famous'], "Qur'an 16:36"),
           q('What did every prophet teach?', 'Worship Allah alone', ['Worship many gods', 'Nothing important'], "Qur'an 21:25"),
           q('Did Allah send messengers to only one nation?', 'No, to every nation', ['Yes, only one', 'Only to kings'], "Qur'an 16:36")]},
 {'id': 'why-books', 'emoji': '📚', 'title': 'Do we believe in the Torah and the Bible?', 'question': 'What about the books before the Qur’an?',
  'cards': [
   text('Yes, Allah sent earlier books', 'Allah gave books to some of His messengers. Believing in all of Allah’s books is part of being a Muslim. We believe in them as Allah first revealed them.'),
   ayah('3:3', 'Allah sent down the Book (the Qur’an) to you with the truth, confirming what came before it, and He sent down the Tawrah and the Injil.', 0, 10),
   text('The books and their messengers', 'The Tawrah (Torah) was given to Musa. The Zabur (Psalms) was given to Dawud. The Injil (Gospel) was given to ‘Isa. The Qur’an was given to Muhammad ﷺ.'),
   ayah('4:163', 'Allah sent revelation to Muhammad ﷺ as He sent it to Nuh and the prophets after him, to Ibrahim, Isma‘il, Ishaq, Ya‘qub and his descendants, ‘Isa, Ayyub, Yunus, Harun and Sulayman, and He gave Dawud the Zabur.'),
   ayah('5:46', 'After them Allah sent ‘Isa son of Maryam, confirming the Tawrah that came before him, and gave him the Injil, with guidance and light in it.', 0, 16, minAge=8),
   ayah('2:285', 'The believers all believe in Allah, His angels, His books and His messengers. We make no difference between any of His messengers.', 8, 19),
   text('Think about it', 'Which book was given to Musa? Which one to ‘Isa? Which one to Muhammad ﷺ?', kind='activity'),
  ],
  'quiz': [q('Do Muslims believe Allah sent earlier books?', 'Yes, we believe in all of Allah’s books', ['No, never', 'Only one book was ever sent'], "Qur'an 2:285"),
           q('Which book was given to Musa?', 'The Tawrah', ['The Zabur', 'The Injil'], "Qur'an 3:3; 5:44"),
           q('Which book was given to ‘Isa?', 'The Injil', ['The Tawrah', 'The Zabur'], "Qur'an 5:46")]},
 {'id': 'why-quran', 'emoji': '📖', 'title': 'So why the Qur’an?', 'question': 'If Allah sent other books, why do we follow the Qur’an?',
  'cards': [
   text('The last message', 'The Qur’an is Allah’s final book, sent to the final messenger. It confirms the true message of the books before it and watches over them.'),
   ayah('5:48', 'Allah sent the Qur’an with the truth, confirming the books before it and watching over them.', 0, 11),
   ayah('33:40', 'Muhammad ﷺ is not the father of any of your men; he is the Messenger of Allah and the last of the prophets.', 0, 11),
   text('Allah promised to protect it', 'Allah made a special promise about the Qur’an: He Himself will protect it. Its words today are the same words the Prophet ﷺ recited. Many Muslims, even children, learn the whole Qur’an by heart.'),
   ayah('15:9', 'It is We who sent down the Reminder (the Qur’an), and it is We who will protect it.'),
   text('The earlier books', 'Allah gave the Tawrah to the scholars of its people to look after. The Qur’an tells us that, over time, some people wrote things with their own hands and said they were from Allah. That is why Muslims follow the Qur’an, the book Allah promised to keep safe, while still respecting the earlier prophets.', minAge=10),
   ayah('5:44', 'Allah sent down the Tawrah with guidance and light. The prophets judged by it, and its scholars were trusted to look after Allah’s book.', 0, 19, minAge=10),
   ayah('2:79', 'Allah warns those who write a book with their own hands and then say, “This is from Allah.”', 0, 10, minAge=10),
   text('Islam: the way of all the prophets', 'Allah tells us that the religion He accepts is Islam: worshipping Him alone and following His messengers. With the Qur’an, that same message reached its final form.'),
   ayah('3:19', 'The religion with Allah is Islam.', 0, 4),
   text('Think about it', 'Why is it special that Allah Himself promised to protect the Qur’an?', kind='activity'),
  ],
  'quiz': [q('Who is the last prophet?', 'Muhammad ﷺ', ['Musa', 'Nuh'], "Qur'an 33:40"),
           q('Who promised to protect the Qur’an?', 'Allah', ['A king', 'Nobody'], "Qur'an 15:9"),
           q('What does the Qur’an do for the books before it?', 'It confirms them and watches over them', ['It ignores them', 'It copies them'], "Qur'an 5:48")]},
 {'id': 'why-family', 'emoji': '🌳', 'title': 'One family of prophets', 'question': 'Are the prophets my friends talk about the same as ours?',
  'cards': [
   text('Names you may know', 'Many prophets in the Qur’an are also known to Jews and Christians, sometimes by English names: Adam; Nuh (Noah); Ibrahim (Abraham); Musa (Moses); Dawud (David); Sulayman (Solomon); Yunus (Jonah); ‘Isa (Jesus); then Muhammad ﷺ, the last prophet.'),
   text('Ibrahim was a Muslim', 'Ibrahim lived long before the Tawrah and the Injil. The Qur’an tells us he worshipped Allah alone and submitted to Him: that is what “Muslim” means.'),
   ayah('3:67', 'Ibrahim was not a Jew or a Christian. He was upright, a Muslim who submitted to Allah, and he never worshipped anyone besides Allah.'),
   ayah('3:84', 'Say: We believe in Allah and what was sent to us, to Ibrahim, Isma‘il, Ishaq, Ya‘qub and their descendants, and what was given to Musa, ‘Isa and the prophets from their Lord. We make no difference between any of them, and we submit to Him.'),
   text('‘Isa spoke about a messenger after him', '‘Isa (Jesus) told his people that a messenger would come after him. The Qur’an gives that messenger’s name: Ahmad, which is a name of Muhammad ﷺ.', minAge=8),
   ayah('61:6', '‘Isa son of Maryam said: Children of Israel, I am Allah’s messenger to you, confirming the Tawrah before me and bringing good news of a messenger after me whose name is Ahmad.', 0, 23, minAge=8),
   text('Think about it', 'Which of these prophets have you heard about from friends or at school?', kind='activity'),
  ],
  'quiz': [q('What is Musa called in English?', 'Moses', ['Noah', 'David'], "Qur'an 3:84"),
           q('What does the Qur’an say Ibrahim was?', 'A Muslim who worshipped Allah alone', ['A king', 'Someone with no religion'], "Qur'an 3:67"),
           q('Do Muslims believe in ‘Isa (Jesus)?', 'Yes, as a prophet of Allah', ['No', 'We never mention him'], "Qur'an 3:84")]},
 {'id': 'why-friends', 'emoji': '🤝', 'title': 'Friends of other faiths', 'question': 'How should I treat people who are not Muslim?',
  'cards': [
   text('Be kind and fair', 'Allah does not stop us from being kind and fair to people of other religions who live peacefully with us. Allah loves people who are fair.'),
   ayah('60:8', 'Allah does not stop you from being good and fair to those who have not fought you because of your religion or driven you from your homes. Allah loves those who are fair.'),
   text('Talk in the best way', 'If you talk about religion with a Jewish or Christian friend, Allah tells us to speak in the best, kindest way and to remember what we share.'),
   ayah('29:46', 'Do not argue with the People of the Book except in the best way.', 0, 7),
   ayah('29:46', 'And say: We believe in what was sent to us and what was sent to you. Our God and your God is One, and we submit to Him.', 12, 24),
   text('Nobody can be forced', 'Faith is in the heart, so nobody can be forced into it. Our job is to live Islam well and be a good example.'),
   ayah('2:256', 'There is no forcing anyone into religion.', 0, 3),
   ayah('49:13', 'People, Allah made you from a male and a female and made you nations and tribes so that you get to know one another. The most honoured of you with Allah is the one who is most mindful of Him.'),
   text('Think about it', 'Think of one kind thing you could do for a friend or neighbour who is not Muslim.', kind='activity'),
  ],
  'quiz': [q('How should we treat peaceful neighbours of other faiths?', 'With kindness and fairness', ['Rudely', 'Ignore them'], "Qur'an 60:8"),
           q('How should we talk about religion with others?', 'In the best, kindest way', ['By shouting', 'By making fun'], "Qur'an 29:46"),
           q('Can anyone be forced to believe?', 'No, there is no forcing in religion', ['Yes', 'Only children'], "Qur'an 2:256")]},
]
for c in chapters:
    for card in c['cards']:
        if card['kind'] == 'ayah':
            assert card['arabic'] in L[card['key']], card['key']
open(out, 'w', encoding='utf8').write(json.dumps(chapters, ensure_ascii=False, indent=1))
print('ok', sum(1 for c in chapters for x in c['cards'] if x['kind']=='ayah'), 'ayah cards')
