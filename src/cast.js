// A receipt always refers to the same actor, even if the two branches are taken in reverse.
export const cast = [
  {
    name:'东哥', title:'盖章不看件', room:'东街驿', art:'couriers', row:0, color:'#ffa96b',
    height:160, w:57, hp:45,
    intro:'撤回？单号给我。什么，脸就是单号？',
    out:'给你盖了个「加急」。可别说我没抬过你一手。',
    gift:'折纸翼', desc:'空中再按一次 {jump}，可以二段跳。',
    clue:'跳开红印。迎着滚来的包裹跳起下劈，把急件退还东哥。',
    book:'东哥每晚盖掉一桶印泥。今天这一章，盖在了撤回键上。',
    moves:[['stomp','parcelRun','rush','stamp'], ['stamp','parcelRun','rush','stomp']]
  }, {
    name:'小陈', title:'原图永存', room:'底片暗房', art:'couriers', row:1, color:'#9be3ff',
    height:143, w:48, hp:62,
    intro:'眼睛往上看。对，就这个！这张比上一张还好。',
    out:'删了，真删了。你说的是哪台相机？',
    gift:'紫光镜片', desc:'瞪眼的光束会穿过敌人，再多打一下。',
    clue:'蓝影记录你刚走过的路线。快门响起后别走回头路，金色底片可打回。',
    book:'每个快门里都关着一小段过去。小陈只挑你眨眼的那段。',
    moves:[['snap','negatives','shot','leap'], ['negatives','burst','leap','negatives']]
  }, {
    name:'狗', title:'夜班急递', room:'守门石狮', art:'hounds', row:0, color:'#ffbc70',
    height:128, w:47, hp:68,
    intro:'汪！（人可以撤回，爪印不行。）',
    out:'汪？（我都藏进信封了，你还寄回来？）',
    gift:'飞毛腿', desc:'地面冲刺的冷却缩短，还能多冲一小段。',
    clue:'消失时看爪印，躲开红线。挥笔打回金信，它就会被自己的急件砸晕。',
    book:'夜里两点，狗钻进街口的信箱。满城的信箱都开始摇尾巴。',
    moves:[['inkRush','pawDive','express','pawDive'], ['pawTrail','inkRush','express','pawDive','inkRush']]
  }, {
    name:'唐狗', title:'御前复读', room:'落款戏台', art:'hounds', row:1, color:'#ffc675',
    height:145, w:51, hp:69,
    intro:'床前明月光，小王翻眼眶。好诗，再转三遍。',
    out:'怪哉，你这一个白眼，怎么还分上下阕？',
    gift:'一纸回风', desc:'下劈弹起时多得一滴墨，空中冲刺也会重置。',
    clue:'折扇去时贴地，回时掠过头顶。跳过第一程，落地等风向反转。',
    book:'卷宗里全是七字句。唯独那张照片底下，它写了八个哈。',
    moves:[['fold','verses','gust'], ['gust','fold','verses','fold']]
  }, {
    name:'王狗', title:'群主的盾', room:'金铃宫', art:'regent', row:0, color:'#ebd680',
    height:177, w:68, hp:60,
    intro:'我们都姓王。今天，必须有一个改群昵称。',
    out:'你赢了。以后群里叫我「小王的狗」可还行？',
    gift:'金铃护封', desc:'生命上限增加一封。',
    clue:'金盾挡正面。悬铃亮起时上挑震掉盾，或等它撞墙后反击。',
    book:'它活了三百年，直到昨晚才知道群主可以转让。',
    moves:[['chime','shield','shield'], ['shield','chime','shield','chime']]
  }, {
    name:'海黎芬', title:'深海长语音', room:'潮声礼堂', art:'regent', row:1, color:'#ffafe1',
    height:179, w:59, hp:72, flying:true,
    intro:'听完这条语音我就删。很短的，五十九秒。',
    out:'刚才那条没声，我再录一遍。小王？人呢？',
    gift:'潮汐墨囊', desc:'凝神回信只需要两滴墨。',
    clue:'涨潮前跳上两侧高台。挥笔击破一颗泡泡，两边的连线都会断开。',
    book:'从前海底有回声。后来，人们才听出那是她在重新录音。',
    moves:[['highWater','voiceNet','pearls'], ['voiceNet','highWater','pearls','highWater']]
  }, {
    name:'斯特恩', title:'凌晨两点整', room:'停摆钟楼', art:'oracle', row:0, color:'#cebbff',
    height:174, w:58, hp:83, flying:true,
    intro:'撤回时限两分钟。按我的表算，你上个月就迟到了。',
    out:'是表停了。我一直不舍得让那一分钟过去。',
    gift:'偷来的一秒', desc:'挥笔连击更快。命中第三笔时多造成一点伤害。',
    clue:'钟针定住后会沿原路倒飞。摆锤到最低点时，跳到台上或冲过它。',
    book:'钟楼每次经过两点都会停顿一下。那是他们拍合照的时间。',
    moves:[['rewind','pendulum','clock'], ['pendulum','time','rewind','pendulum']]
  }, {
    name:'阿兹尔', title:'万印之主', room:'千印天穹', art:'oracle', row:1, color:'#ffd276',
    height:218, w:71, hp:174, flying:true,
    intro:'全城只剩一份了。猜猜看，是谁按下了「再印一张」？',
    out:'是你自己。你在背面写着，等大家再见面时，记得带上它。',
    gift:'仅此一张', desc:'最后一张照片落在了你手里。',
    clue:'金印能打回独眼。看准旋转的缺口，两界封缄时跟着「生」字换位。',
    book:'它替这座城保存每一份舍不得删除的东西，包括那些撤回的消息。',
    moves:[
      ['orbit','script','dive','lotus'],
      ['decree','lotus','dive','orbit'],
      ['orbit','sun','decree','edict','dive','sun']
    ]
  }
]
// A reflection is a voluntary duel, never a ninth main-story receipt.
const reflection={
  name:'镜中小王',title:'对方正在输入',room:'照影台',color:'#e6c3ff',
  height:139,w:39,hp:72,
  intro:'你先出招。我保证不抄。你信吗？',
  out:'合照？那我站哪边？算了，看起来都像我。',
  gift:'镜中合照',desc:'打开合照底片，翻到「镜像」。这次你能同时换两张脸。',
  clue:'镜中人会学你上一招。连中三笔后它会结镜，跳跃、冲刺或瞪眼就能打破。',
  moves:[['rush'],['turn']]
}
export const fighter=id=>id===8?reflection:cast[id]
export const intro = [
  ['小王','凌晨一点五十九分。我往群里发了个表情包。'],
  ['小王','不对。怎么是我自己的脸？！'],
  ['夜班信使','你点了撤回。夜邮城却已经印好了七份。'],
  ['夜班信使','去拿回七张回执吧。天亮前，印神手里还有最后一张。']
]
export const endings = [
  [
    ['小王','长按。撤回。确认。'],
    ['夜班信使','所有人都没收到那张表情包。夜邮城安静了整整一秒。'],
    ['小陈','兄弟们，照片我没存。刚才他撤回的过程，我录屏了。'],
    ['小王','……群主，把我踢了吧。']
  ],[
    ['小王','算了。最后这一张，寄给大家。'],
    ['夜班信使','照片背面多了一行字。下回拍合照，一个也不许少。'],
    ['东哥','收到。'],
    ['小陈','收到。'],
    ['狗','汪。'],
    ['小王','行了行了。下回你们谁也不准睁眼。']
  ]
]
export const strips = [
  '拍照前，东哥说喊到三。结果他喊了「一、二、茄子」。',
  '一小片沾着口水的底片。背后按着一枚爪印。',
  '唐狗在合照边上写了七言绝句，把小王那颗痣当成句号。',
  '王狗原本在最前排。后来它叼走了三脚架。',
  '小陈的自拍杆伸得太长。九个人，只拍到了两个鼻孔。',
  '海黎芬说，笑不出来的时候，把那条语音倒过来听。',
  '钟停的那刻，每个人都在笑。连举着相机的人也在画面里。',
  '背后是小王的字。这是我们上次到齐的日子。'
]
export const bestiary = [
  ['印泥团','蹲下后蹦起来咬人。把它当落脚点，向下出笔。'],
  ['灯笼蝠','拍两次翅膀再俯冲。抬头一笔，灯灭。'],
  ['退件箱','定时吐出金色信封。挥笔寄回去，邮费到付。']
]
