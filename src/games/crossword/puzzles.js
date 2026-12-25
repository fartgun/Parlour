// Made by tools/crossword/build.mjs from the clue banks beside it: change
// those, not this. Every clue was written for Parlour.
// A puzzle is its rows, then a 0 or 1 for each answer (across, then down, in
// reading order): which of the word's two clues it uses. New puzzles go on
// the end, because saves know a puzzle by its number.
export const PUZZLES = {
  easy: `receipt/e#h#d#e/fee#ice/e#d#o#n/red#tea/e#a#i#g/earache 0000000000
#sticky/l#o#e#o/earring/a#n#l#u/glacier/u#d#n#t/enough# 00000000
object#/r#u#l#i/cushion/h#t#m#s/imitate/d#c#t#c/#detect 00000000
dessert/o#t#l#i/trapeze/##r#m##/lottery/i#e#n#e/pirates 0000000000
#phrase/a#o#m#l/disease/v#t#z#v/imagine/c#g#n#n/energy# 00000000
mug#cup/i#o#o#e/rooster/a#d#t#f/cabbage/l#y#g#c/eve#eat 0000000000
deposit/u#e#p#o/genuine/##g#n##/sausage/i#i#c#a/panther 0000000000
italian/n#i#m#o/fir#paw/l#p#r#h/ado#one/t#r#v#r/extreme 0000000000
autumn#/n#o#a#p/council/h#r#h#a/opinion/r#s#n#e/#street 00000000
popular/i#a#i#e/goddess/m#####p/example/n#g#u#c/thought 0000000000
artist#/p#r#n#s/peacock/e#c#w#e/attempt/r#o#a#c/#branch 00000000
opening/c#x#n#r/top#spa/o#e#t#m/pen#arm/u#s#n#a/shelter 0000000000
caribou/o#e#e#n/lap#ash/l#l#r#a/era#dip/c#c#e#p/tuesday 0000000000
passage/l#l#v#n/ape#old/s#e#c#l/tip#ace/i#e#d#s/curious 0000000000
sparrow/a#c#o#i/workman/##o#a##/cabinet/a#a#c#o/pottery 0000000000
#shovel/##a#i#e/gorilla/r#v#l#v/average/p#s#i##/eating# 00000000
off#pan/r#e#a#u/plaster/h#t#i#s/athlete/n#e#n#r/sir#try 0000000000
gut#ebb/o#a#l#r/giraffe/g#####a/lawsuit/e#h#s#h/sty#eye 000000000000
cow#add/h#e#r#e/insects/p#t#h#k/present/e#r#r#o/run#yap 0000000000
arc#pup/n#r#o#a/trumpet/l#m#c#t/explode/r#e#r#r/sit#nun 0000000000
#damson/s#u#e#e/package/r#t#s#d/initial/n#o#d#e/ginger# 00000000
too#owe/r#r#c#l/excited/a#h#o#e/chamber/l#r#e#l/end#ray 0000000000
custard/o#a#i#o/bet#duo/b#####r/lid#dew/e#u#o#a/robbery 000000000000
shallow/e#n#e#o/written/##m#t##/seagull/u#l#c#a/mystery 0000000000
planets/o#r#l#e/terrace/##i#s##/invited/m#a#i#e/pelican 0000000000
lab#she/o#i#e#y/bandage/s#####b/trainer/e#n#i#o/rat#bow 000000000000
#often#/e#i#m#b/van#oil/e#a#t#i/nil#inn/t#l#o#k/#lying# 0000000000
sister#/u#a#x#g/bud#pea/w#n#l#l/axe#owl/y#s#r#o/#asleep 0000000000
radish#/e#r#u##/channel/a#c#r#i/pouring/##l#s#h/#talent 00000000
hug#pop/u#r#i#y/stapler/b#n#g#a/anagram/n#r#i#i/dry#mad 0000000000
almonds/n#e#o#i/central/i#####e/explain/n#i#r#c/theatre 0000000000
officer/u#i#o#a/raccoon/##t#k##/waiting/i#o#n#o/tonight 0000000000
recipes/a#u#l#a/mermaid/##t#y##/traffic/a#i#u#r/penalty 0000000000
trouble/o#u#r#l/network/##s#w##/science/k#d#i#g/iceberg 0000000000
teacher/a#r#a#u/nothing/##i#r##/recycle/o#l#u#w/wrestle 0000000000
buy#bad/i#a#o#i/cymbals/y#####p/careful/l#i#e#a/elm#way 000000000000
ostrich/r#e#m#e/bargain/##r#g##/ceiling/u#e#n#e/perfect 0000000000
#seesaw/##x#h#a/without/o#i#r#e/monster/a#c#e##/nature# 00000000
peg#pip/a#r#r#a/reality/k#v#v#m/imitate/n#t#t#n/guy#eat 0000000000
#rabbit/e#c#u#h/deceive/i#o#l#o/thunder/o#n#e#y/return# 00000000
refugee/i#i#l#g/buffalo/##t#c##/beehive/a#e#e#e/general 0000000000
decade#/o#a#i#o/lullaby/l#o#m#s/airport/r#i#n#e/#reader 00000000
#island/##w#m#i/#lizard/##m#z##/remain#/i#e#n##/garage# 00000000
effect#/a#a#h##/cycle##/h#t#e#g/##outer/##r#a#i/#python 00000000
nowhere/a#a#x#v/postage/##h#m##/slipper/i#n#l#u/pigment 0000000000
oasis##/r#e#w#r/college/h#f#a#s/idiotic/d#s#e#u/##horse 00000000
recipe#/e#i#l#s/dormant/u#c#s#o/counter/e#i#i#m/#sticky 00000000
defence/i#l#o#a/shutter/e#####l/avocado/s#p#t#b/extreme 0000000000
trapeze/o#g#y#n/pretend/p#####l/improve/n#o#r#s/goddess 0000000000
#twice#/e#e#h#w/volcano/e#c#p#r/rooster/y#m#e#y/#berry# 00000000
cue#rob/y#d#e#a/council/l#c#e#a/italian/s#t#p#c/tie#toe 0000000000
rid#cap/a#e#o#a/instant/n#s#s#t/breathe/o#r#e#r/wet#run 0000000000
#smooth/o#o#p#a/foreign/f#n#n#d/initial/c#n#o#e/engine# 00000000
rip#jar/e#a#u#h/caribou/o#s#i#b/vanilla/e#i#e#r/rap#ebb 0000000000
#square/##u#d#a/#ladder/s#r#r#n/kitten#/i#e#s##/phrase# 00000000
success/u#u#l#k/nursery/##i#m##/protect/a#u#n#i/desktop 0000000000
speech#/p#c#a#s/halibut/e#i#b#r/replace/e#s#g#e/#defeat 00000000
##steal/##a#l#a/privacy/u#l#s#e/printer/i#n#i##/logic## 00000000
almost#/p#i#o#c/parsley/e#a#d#g/auction/r#l#e#e/#secret 00000000
maths##/a#h#a##/produce/l#u#s#l/england/##h#g#e/##their 00000000
dye#was/e#m#i#u/popular/o#e#l#g/service/i#o#n#o/tar#gin 0000000000
mop#cud/u#r#o#u/snowman/t#j#p#g/average/r#c#s#o/dot#sin 0000000000
steep##/u#a#a#l/marmite/m#a#n#a/excited/r#h#e#e/##error 00000000
#scale#/t#h#e##/uniform/n#p#p#a/applaud/##e#r#e/#bride# 00000000
blossom/a#r#c#a/raccoon/##h#o##/plaster/i#r#e#a/elderly 0000000000
planets/r#w#r#a/emerald/s#####n/expense/n#a#o#s/towards 0000000000
classic/a#i#o#h/romance/e#####d/forward/u#u#c#a/lobster 0000000000
wrapper/e#n#r#u/boxroom/##i#m##/cooking/a#u#s#o/respect 0000000000
leg#hum/e#e#e#y/almonds/t#####t/hostage/e#a#r#r/raw#key 000000000000
attic##/d#e#l#e/version/i#r#m#e/chamber/e#c#e#g/##early 00000000
feather/i#r#a#u/nothing/##i#r##/recycle/a#l#u#w/theatre 0000000000
bicycle/a#a#l#a/terrier/##d#m##/spinach/e#a#t#a/archery 0000000000
acrobat/r#o#u#r/tub#foe/w#b#f#a/one#arc/r#r#l#l/keyhole 0000000000
#cause#/s#n#p#a/letters/e#i#c#h/enquire/p#u#a#s/#reply# 00000000
#slowly/c#a#h#o/running/i#t#s#u/shelter/i#r#l#t/singer# 00000000
cob#jam/a#a#o#a/banquet/##d#r##/trainer/e#g#e#u/ale#yet 000000000000
dad#nap/u#i#a#i/seagull/t#m#g#g/brother/i#n#t#i/nod#yam 0000000000
awful##/n#u#o#c/stretch/w#####e/explore/r#u#d#r/##badly 0000000000
radish#/e#e#p#k/declare/u#e#r#n/chicken/e#v#l#e/#cereal 00000000
tissue#/a#l#n##/sheriff/t#e#c#l/explode/##e#r#s/#branch 00000000
bounce#/r#n#a#a/oak#mob/n#n#p#s/zoo#ice/e#w#n#n/#knight 0000000000
before#/u#i#e#p/bog#flu/b#h#u#d/let#god/e#e#e#l/#breeze 0000000000
dole###/e#i###o/century/a#e#n#s/dentist/e###t#e/###deer 00000000
fossil#/a#a#n#l/cot#she/i#c#e#g/ash#cue/l#e#t#n/#closed 0000000000
behind#/u#o#i#b/cobbler/k#####i/evening/t#g#n#h/#rocket 0000000000
#object/##u#x#o/##ratio/s#g#i#l/nylon##/a#a#c##/pirate# 00000000
pirates/e#e#o#a/ail#rod/##a#n##/fox#add/i#e#d#a/bedroom 000000000000
obvious/r#a#u#t/pin#two/h#i#s#p/all#imp/n#l#d#e/seaweed 0000000000
#height/s#a#e#h/partner/h#l#u#o/emotion/r#b#n#e/eleven# 00000000
#afraid/##a#p#i/patient/i#####c/through/c#i#s##/hidden# 0000000000
tug#ask/o#a#d#i/popcorn/p#####g/invited/n#e#a#o/gut#gym 000000000000
set#pup/c#h#e#o/animals/n#r#n#t/disturb/a#t#t#o/lay#six 0000000000
runner#/e#e#l#a/vitamin/e#####i/anagram/l#g#i#a/#herbal 0000000000
address/i#a#c#p/royalty/##t#i##/slipper/e#m#s#e/weekend 0000000000
nut#cod/o#u#a#u/wrestle/##s#f##/wedding/i#a#s#u/guy#him 000000000000
bid#new/e#r#e#o/chapter/a#w#w#k/uniform/s#n#r#a/egg#kin 0000000000
focus##/i#h#t#r/die#axe/d#e#t#a/lit#ill/e#a#o#l/##honey 0000000000
racket#/e#o#m#s/concert/o#q#r#a/rhubarb/d#e#l#l/#fridge 00000000
hub#sat/o#e#e#o/pelican/e#i#t#i/feeling/u#v#o#h/lie#not 0000000000
refer##/e#a#a#p/strange/u#####t/leather/t#r#i#o/##model 0000000000`.split('\n'),
  medium: `#anteater/e#e#e#u#e/level#bus/e#e#####i/pure#arid/h#####h#e/age#reign/n#r#a#n#t/teaspoon# 1011110011110111
sake#than/p#i#e#e#u/end#melon/e###p#l##/dangerous/##i#r###w/tango#hoe/e#j#r#o#a/near#star 001011101100110000
pray#chin/i#t#r#u#e/there#mix/y###q#i#t/##fluid##/s#l#e###h/who#scare/i#c#t#l#a/make#flap 000000001010100101
#marathon/u#u#t#u#o/mad#ought/b#i#m###e/riot#crab/e###a#a#o/later#two/l#o#e#i#k/avocados# 0101011111101101
cud#power/a#r#r#a#a/photo#rim/e#v#f####/#seventy#/####s#i#s/wet#sight/a#e#o#e#a/stair#rug 111111001010110111
door#sky#/i#u#g#e#f/nerve#bee/o###n#a#b/september/a#r#r###u/use#arena/r#s#l#l#r/#ask#okay 0101011101101101
topic#hop/i#r#h#e#a/duo#arrow/y#u#m####/##dream##/####l#i#a/place#new/e#i#o#u#a/nil#nasty 011000111001111111
cat###can/l#o#w#h#e/inn#exist/m###e#n##/breakfast/##x#e###r/grain#boa/u#c#d#e#m/mat###gap 011000111110111110
even#swap/c#n#a#a#a/hit#magic/o#e#a###e/#grizzly#/s###i#a#g/ocean#ban/i#l#g#e#a/lift#plot 100111110110110011
tonic#cub/i#o#l#a#e/mud#apron/e###s#g#d/#passion#/s#t#r###b/igloo#see/n#a#o#e#a/gas#motor 011110110010110011
brew#owl#/u#q###o##/true#lens/c#a#j###u/halloween/e###y#n#r/rest#semi/##a###m#s/#eye#type 1110011100111100
#act#itch/s#u#o#a#o/attic#bun/n###t#l#e/discovery/w#t#p###b/ivy#unite/c#l#s#n#e/heel#ski# 1010111111011101
#ebb#also/b#e#g#e#m/order#axe/o###u#s#l/kilometre/w#e#b###t/old#limit/r#g#e#a#e/meet#ant# 1011010011000011
edit#ace#/s#l#u#r##/colander#/a###i#a#i/policeman/e#e#o###s/#overtake/##e#n#g#c/#fry#goat 11000001101111
#fit#club/g#n###o#a/imp#metal/g#u#a###a/afternoon/n###s#l#c/tooth#ice/i#u###v#d/city#jet# 0010111010111010
###absent/h###r#x#a/apple#pan/m#r#a#l##/#postman#/##b#h#i#d/oil#inner/d#e#n###y/damage### 11101101110011
bowl#stay/a#a###i#a/big#owner/y#o#n###d/#ancient#/i###o#u#i/clean#rod/o#g###s#l/noon#were 101010110001101011
bloom####/l#p#i#w#s/oat#chest/t#i#r#e#y/##clock##/a#i#w#e#o/drama#nib/o#n#v#d#e/####essay 01010110000110
boss#isle/r#p#i#n#a/again#air/i###i#i##/nightclub/##r#i###a/awe#alert/s#e#l#w#o/hide#keen 101101000011111011
crescent#/u#a#r#o#e/paste#tax/b#e#w###p/only#oral/a###f#i#o/rip#eager/d#o#a#h#e/#operator 1110011000110001
#painting/a#i#i#m#r/dad#grade/d###h#g#y/#weather#/n#a#m###g/extra#ale/w#e#r#r#t/sentence# 1101010100111011
sit##ore#/o#u#t#i##/language#/i#i#e####/dachshund/####d#n#i/#vacation/##p#y#o#e/#peg##nor 11001110111001
yolk#toll/e#a#f#t#o/super#hay/####e#e#a/cathedral/o#e#d####/bin#orbit/r#t#m#u#r/ache#ugly 000101101110100001
flu#depth/i#p#a#u#i/bison#tug/##e#d###h/#stretch#/e###l#l##/pub#irony/i#i#o#t#a/cabin#hip 100111010100100011
bow#smart/o#i#u#r#i/lid#naked/d#o#f###e/#twelfth#/s###o#i#s/throw#gin/e#a#e#h#a/water#top 111000111100100011
#orb##pie/c#a#s#e#l/red#chase/a#i#o###v/chocolate/k###t#b#n/issue#bet/n#u#r#e#h/gem##dye# 1111111110111111
sack#user/a#o#p#t#u/under#aim/n###o#g##/apartment/##n#e###e/fig#shore/u#e#t#a#t/norm#arch 100101111010101001
fur#angel/a#u#e#y#o/dam#roman/e#b#o###g/#vampire#/s###l#a#s/tiara#vet/e#r#n#e#e/metre#nap 101000101011111001
size#amid/e#o#l#o#r/above#tie/####g#t#s/skeletons/w#l#n####/owe#delay/r#c#s#i#a/duty#jerk 000101100110100011
maze#shy#/u#e#l#i#g/sob#elder/i#r#o###e/champagne/i###a#l#n/adder#off/n#i#d#v#l/#opt#rely 1111011101111001
sharp#jar/i#r#i#u#o/demon#mob/e###e#b#e/#hexagon#/s#m#p###s/pip#pulse/i#t#l#o#a/toy#eight 010101011011100001
pat#chair/u#e#r#g#a/piano#elm/##c#c###p/#through#/a###d#u##/jog#ideal/a#u#l#s#a/rhyme#tub 101110011101110111
ripe#chat/a#i#b#o#e/fix#rebel/t#i#a###l/#heavily#/u###e#o#s/spear#cow/e#a#y#a#a/data#clan 011111100101010001
due#amber/a#r#s#a#a/trait#kit/e###r#e#e/#labours#/g#f#n###v/rut#agree/a#e#u#u#r/burst#bay 101001110111100101
fete#spy#/o#r#h#o#r/opera#doe/t#n#b###i/badminton/a###t#w#d/lit#alive/l#a#t#s#e/#egg#stir 1101011110111001
flash#jam/a#l#o#u#u/who#night/n#n#e###e/#recycle#/s###m#i#i/hippo#van/e#a#o#e#c/day#north 111111100100100010
mode#this/u#r###u#h/grass#too/##i#o###r/candlelit/h###a#u##/eel#range/e#a###a#v/kiwi#brie 110111001111001011
mop#lorry/y#l#i#i#e/tea#medal/h#z#e###l/#hamster#/t###t#n#s/hello#jaw/e#i#n#o#i/maple#yam 111111111001100001
audio#vow/t#i#r#i#a/one#acorn/m###n#l#d/#program#/o#i#u###e/digit#nun/d#i#a#o#v/sad#newly 001010110011000101
chain#few/a#t#e#o#i/fee#world/e###s#g#e/#stapler#/a#r#a###f/cheap#ail/i#a#e#l#e/dot#relax 011010010111100101
dive#box#/i#i#d#a#s/solve#kin/a#l#f###o/scarecrow/t###n#a#f/elf#china/r#a#e#s#l/#inn#sell 1001011110011101
wish#wolf/i#t#d#w#i/duo#ruler/t#r#o####/hamburger/####g#r#i/forth#end/l#u#t#e#g/yoga#once 001100010010110011
#why#pool/v#a#i#u#i/often#gum/l###s#h#e/carpenter/a#a#c###i/nut#tonic/i#i#s#e#k/cook#own# 1011111010100100
#cardigan/a#r#i#o#e/sugar#toe/k#u#e###d/#peacock#/d###t#l#e/our#ivory/l#a#o#u#e/lemonade# 0111110001001010
#grateful/##o#a#i#e/may#panic/i#a#e###t/sale#menu/t###p#x#r/awful#ace/k#a#u#c##/estimate# 0001011010110001
jab#award/u#a#m#l#u/scrub#ice/t###u#k#l/#shelter#/i#u#a###v/tar#noise/e#r#c#v#s/maybe#yet 010111111111111110
#sky#she#/c#o#k#o##/leave#wed/o#l#y###r/spaghetti/e###o#h#v/dug#loose/##o#e#r#r/#odd#ant# 0111011000011101
into#scan/n#a#p#a#o/panda#rod/u###t#g##/territory/##a#e###e/pad#ninja/o#a#t#i#s/torn#slot 001101101110111011
sail#fax#/n#l#s#r#p/oil#clear/w###i#n#o/boomerang/a#r#n###r/logic#foe/l#a#e#a#s/#ink#iris 0110011101101001
animal###/m#n#l#b#p/bat#small/i#e#o#g#a/tire#duet/i#n#k#e#f/ocean#two/n#t#i#t#r/###stream 11101010001110
endless##/t#i#w#p##/hedgehog#/i#####r#s/cube#stop/s#l#####e/#nuisance/##e#i#e#c/##scratch 10111011101110
#daffodil/o#c#i#i#u/let#right/d#o#e###e/#brownie#/a###o#n#e/ulcer#nib/n#u#k#e#b/treasure# 0111001101010011
##inflate/a#m#i#i#a/spa#rider/h#g#e###l/#respect#/a###l#h#c/quota#ego/u#a#c#s#b/antlers## 1111011100010110
#dominoes/i#u#n#a#e/maths#sun/p###o#i#d/#chemist#/d#u#n###a/rim#index/u#i#a#e#e/medicine# 0111100111111111
site#use#/t#a###p##/reptiles#/i###g#n#b/knowledge/e#w#o###e/#innocent/##e###a#l/#cry#tree 01000111101011
war#label/i#o#i#u#a/flu#visit/e#g#e###e/#charity#/i###p#r#d/tango#ore/c#o#o#u#e/hotel#tip 011000101100011101
#act#fry#/v#a#c#h#d/orb#olive/u###o#n#s/clockwork/h#t#i###t/eaten#ado/r#e#g#g#p/#ark#job# 1110001001001111
lap##awe#/a#a#a#a#d/upset#ski/g#t#h###s/headlight/t###e#r#a/elk#train/r#e#e#p#c/#dye##hoe 1111001100011111
control##/u#a#a#o#e/river#wax/t#a#e###p/able#oral/i###g#a#o/nap#upper/s#e#r#i#e/##thunder 1000110111011001
bee#cold#/a#x#o#i#s/cot#lodge/k#r#o###w/#january#/a###r#i#s/dwarf#vet/d#p#u#a#a/#deal#leg 001000001110010101
kangaroo#/i#e#u#v#s/tax#theft/e#t#h#n#y/###web###/o#b#n#s#s/fleet#owe/f#e#i#l#m/#broccoli 0011010001011010
damp#pass/e#u#t#r#h/waste#car/##i#a###u/recycling/u###h#s##/gas#easel/b#e#r#u#a/year#rely 010101111111011011
dual#grid/u#l#l#a#a/blaze#win/##r#t###c/timetable/r###u#r##/oar#climb/l#a#e#n#i/land#aged 100101010101111011
perk#oboe/r#o#a#r#a/orbit#opt/o###t#o##/fisherman/##w#m###y/see#pearl/o#e#t#i#o/note#gran 000001111011110111
hub#young/u#o#e#n#o/glass#ten/####t#i#e/#gazelle#/t#n#r####/yak#decay/p#l#a#u#a/every#pip 110110011001010110
fur#large/l#u#a#i#v/elm#noble/a#b#d###r/#mansion#/s###c#f#e/pizza#fox/o#o#p#e#i/those#rut 101110101000101010
#squirrel/d#u#d#u#a/alive#bad/u#e#a###y/gut###sob/h###s#t#i/tag#layer/e#e#i#l#d/remember# 1011011000101100
hope#epic/a#a#h#u#h/zip#angle/e#e#m###f/#crumble#/a###o#e#s/comic#map/r#u#k#o#i/edge#unit 110101100001000011
sock#slam/i#r#d#a#i/pea#urban/##w#n###o/alligator/s###e#r##/hippo#ale/e#i#n#i#g/sigh#slug 011110100100111011
side#art#/p#o#q#i##/language#/a#o#a###e/surprised/h###t#k#i/#forecast/##n#r#t#o/#men#dear 11100101011111
#eve#grew/u#o#b#o#a/now#lower/i#e#a###d/volunteer/e###k#m#o/rhyme#pub/s#e#t#t#e/ease#gym# 1001001110111011
him#cord#/o#o#a#u#d/meter#nor/e#t#d###y/#cowboys#/t###o#i#e/red#ahead/y#o#r#l#i/#feed#dot 110101001110110100
#alphabet/t#u#e#u#o/range#dog/i#c#l###e/ache#what/n###w#e#h/get#agree/l#i#s#o#r/elephant# 1111000100110111
#fog#shy#/u#u#a#e#r/nut#nurse/i#e#c###c/furniture/o###e#n#i/robin#cap/m#o#t#l#t/#own#hen# 1000001111010100
puff#why#/o#i#b#a#t/six#route/t###e#n#r/character/o#f#t###i/ditch#cub/e#e#e#u#l/#arm#idle 0110110100001010
#headache/j#a#e#a#v/eight#toe/t#l#e###n/#peacock#/e###t#r#f/cow#ideal/h#o#v#s#y/omelette# 0011011011001000
jump#trim/a#o#c#e#a/zebra#pit/z###n#l#e/#goodbye#/o#p#l###m/due#entry/d#r#s#o#t/seam#inch 010110100101101011
#electric/s#i#u#e#i/hop#roast/e###r#l#y/###beg###/c#l#n###s/about#dip/s#a#l#i#y/honeybee# 1011010001110010
argument#/r#o#o#o#b/mud#unite/y###s#s#d/#freezer#/w#a#t###f/adder#pie/y#i#a#a#l/#hospital 0000010010011100
hum#catch/i#a#o#i#a/peg#candy/##i#k####/##curry##/####o#a##/villa#cod/o#i#c#h#u/watch#tug 100011010100010110
some#oval/t#a###i#o/ray#front/a###e#l##/waterfall/##r#r###o/study#fib/u#s###i#b/moth#ugly 111000000011100010
jaw#porch/a#o#a#o#u/bonus#bit/####s#o##/#poverty#/##r#n####/wig#groom/i#a#e#a#a/tenor#kit 000101011111101111
buy###top/a#e#d#o#a/title#wed/o###n#e##/nightclub/##r#i###o/fee#sober/e#a#t#a#e/wet###rid 101111111110111000
boy###bag/i#o#a#o#e/bound#gin/##t#d###i/otherwise/r###e#r##/did#sloth/e#a#s#n#a/rum###yam 010001011111110111
but#play#/a#h#i#i#e/stone#man/e#r#r###v/bone#isle/a###u#t#l/log#piano/l#a#o#f#p/#spin#foe 101111000101010010
#pheasant/p#a#e#p#e/enter#pin/n###o#l#t/#wrapper#/s#i#l###c/hid#amber/o#g#n#e#y/eleventh# 1011010100001011
soft#used/i#a#e#a#i/relax#wag/##s#t###i/president/o###n#a##/put#carol/p#a#t#t#a/yarn#show 011100100001110010
#operator/f#a#o#a#a/loyal#sat/a###l#t##/took#leak/##f#i###e/bat#recap/i#e#i#u#t/gangster# 101100111111001101
depth#sin/e#a#a#u#i/bun#logic/t###l#a#e/#labours#/l#l#w###k/alike#fan/m#e#e#a#e/ban#nerve 111010001001010101
jug##this/o#r#r#o#u/brake#bin/##v#c###n/everybody/l###c#t##/dad#later/e#e#e#e#i/rang##rap 001010010111011000
baby#whip/a#a#d#o#e/day#adult/g###r#s##/excellent/##h#i###e/grown#fun/o#r#g#i#s/tidy#free 111111110010001010
#wear#kid/s#l#o#i#u/cab#panic/i#o#e###k/sewn#evil/s###g#o#i/other#can/r#o#o#a#g/set#well# 011110100100000011
pipe#clam/o#h#w#o#i/tooth#wax/##t#i###e/crossword/o###p#n##/mad#exist/e#e#r#o#o/town#envy 000110101001110101
#avocados/o#e#a#i#l/bug#vague/s#a#e###e/tank#swap/a###t#o#i/cycle#ran/l#u#r#s#g/estimate# 0100111100011110
roman#fit/u#i#e#l#e/box#whose/y###s#u#n/#prepare#/s#o#a###s/trump#sit/a#n#e#a#i/bid#radar 111101010110101001
topic#say/e#u#h#a#o/super#leg/t###i#a#a/#seaside#/f#n#t###p/lie#major/a#m#a#a#o/guy#strip 111111010110101010
#fax#stem/b#g#a#a#e/alert#pod/l#n#t###i/authentic/n###m#r#i/car#plain/e#a#t#d#e/dawn#key# 0111001001010011
mask##how/u#o#e#i#i/sun#linen/i###d#g##/chameleon/##r#r###o/coral#rob/u#o#y#i#l/paw##able 010100011000011011
tick#them/i#o#e#a#a/album#zip/r###e#e##/australia/##i#a###p/fin#laser/a#c#d#e#o/then#twin 010111000111011001
jam#camel/u#a#a#o#a/sip#rapid/t#l#p###y/#seventy#/s###n#u#s/light#let/o#u#e#i#o/tutor#pop 011101111000101001`.split('\n'),
  hard: `loudspeaker/o#n#a#l#i#u/balance#tug/s#u#d#v####/tick#velvet/e#k#c#n#i#r/rhythm#flea/####e#l#l#p/hub#educate/i#u#s#m#g#z/masterpiece 1111111111111111111111
wage#bottom/i#r#w#x#e#o/granary#men/##n#x#g#p#s/code#desert/u#f#p#n#r#e/reason#fair/t#t#t#a#t##/ash#account/i#e#t#t#r#a/narrow#leap 1111111111111111111111
sober#plead/q#i#a#i#m#a/urban#paper/a#######e#k/skateboard#/h#n#r#r#o#m/#strawberry/w#l#######s/ahead#visit/s#r#a#e#o#i/pasty#tunic 111111111111111111111111
grapefruit#/a#r#x#e#v#w/sheriff#ore/##n#s#e#r#a/start#royal/i#########t/guess#catch/n#a#o#r#i##/ant#leopard/l#e#v#s#r#a/#understand 1111111111111111111111
stretch#nod/i#a#o#u#i#i/cut#manager/k#t#b#g#h#e/#fly#arctic/p#e#t#y#i#t/rescue#end#/o#n#r#f#g#o/flannel#aim/i#k#i#a#l#e/toe#pattern 1111111111111111111111
waste##user/e#h#x#a#c#i/boa#inn#rob/s#k#t#g#e##/idea#growth/t#s#w#y#d#i/empire#frog/##e#i#w#i#h/tea#spa#vow/i#r#t#r#e#a/peel##mercy 111111111111111111111111
hopeful#was/a#r#l#i#i#t/iceberg#too/r#s#w#h###r/diet#stormy/r#n#s#s#e#t/estate#ache/s###r#v#e#l/sum#initial/e#a#c#s#p#e/rip#tractor 1111111111111111111111
cardiac#cap/o#a#n#a#l#e/tried#union/##n#e#l#f#a/shy#painful/u###e#f###t/channel#cry/c#r#d#o#h##/eagle#waist/s#u#n#e#n#w/see#tornado 1111111111111111111111
tape#chorus/h#i#u#e#a#u/eel#parsnip/r#o#p#e#g#e/mother#peer/o###r#t###m/most#banana/e#y#r#k#c#r/terrace#oak/e#u#i#n#r#e/ripple#knot 1111111111111111111111
message#arc/a#o#w#s#w#a/rim#ancient/s#e#y#a###e/hoof#appear/m#n#p#e#m#p/avenue#semi/l###b#t#r#l/loyalty#all/o#e#i#p#l#a/wet#cheddar 1111111111111111111111
twelfth#cud/e#w#a#e#l#e/electrician/t###e#g#m#s/heap#phrase/##r#c#t#t##/patrol#term/u#w#l#t###a/photography/p#r#u#i#u#o/yak#rooster 1111111111111111111111
input#pitch/m#i#i#i#h#i/ate#disturb/g###e#t#n#e/into#folder/n#e#l#l#e#n/afraid#aria/t#r#t#s###t/idiotic#ski/o#e#l#a#o#o/nurse#robin 1111111111111111111111
hush#prison/i#i###a#e#e/perhaps#art/####e#p#w##/hit#robbery/o#r#o#e#e#a/wrapper#dam/##f#l#r####/elf#anybody/b#i#n###a#a/bucket#stop 111111111111111111111111
##yacht#mud/t#i#o#a#e#i/one#pirates/u#l#e#g#a#h/ride#yellow/n###i#t###a/absent#mars/m#c#s#a#d#h/earring#doe/n#u#d#e#e#r/tub#elder## 1111111111111111111111
ripe#smooth/a#u#e#i#f#e/paradox#fox/##s#i###e#a/wrestle#rig/i###o#x###o/nap#raccoon/d#a###e#l##/own#chemist/w#i#a#d#v#o/second#very 111111111111111111111111
#swap#sheep/b#r#a#a#g#o/reign#troop/i#t#c#####u/cat#arrival/k#e#k#u#a#a/lantern#nut/a#####n#i#i/yeast#igloo/e#r#i#n#l#n/roman#glad# 1111111111111111111111
west#truck#/i#a#s#i#o##/pumpkin#use/e#e#y#g#p#a/####similar/s#s#c#a#e#n/towards####/a#i#a#t#t#b/bit#prepare/##c#e#r#l#l/#where#peat 11111111111111111111
pepper#avid/y#o#v#r#i#y/row#example/a#e#r#i#e##/marry#north/i###t#f###a/depth#often/##o#i#r#a#d/silence#nib/e#a#g#s#g#a/turn#strong 1111111111111111111111
venison#hat/o#e#o#a#o#e/circuit#pan/a#v#l#i###o/look#wonder/##u#b#n#i##/museum#isle/o###f#k#c#v/ill#failure/s#a#e#w#s#r/try#thirsty 111111111111111111111111
fame#umpire/o#a###a#v#a/recover#yes/e#h#e#m###t/sting#aid##/t#n#e#l#a#c/##eat#agree/c###a#d#l#l/lit#beehive/a#e#l###n#r/winner#ugly 1111111111111111111111
visible#mop/o#a#e#l#a#a/total#minus/e#c#i#####t/#wheelchair/i#e#v#o#c#y/silverware#/l#####b#o#s/atlas#orbit/n#o#a#y#a#e/dew#desktop 1111111111111111111111
jog#england/e#o#c#u#p#a/width#thorn/e###o#t#l#c/luck#before/##o#b#r#g##/symbol#myth/c#p#t#s###e/react#koala/e#s#l#i#i#r/western#rat 111111111111111111111111
prince##fit/l#n#o#f#i#a/ask#partner/y###p#y#a##/fibre##slid/u#a#r#s#l#o/lord##layer/##g#o#o###m/shallow#pea/i#i#d#l#i#n/tan##cygnet 111111111111111111111111
caribou#jug/e#e#e#s#a#e/declare#win/a#i#n#f###i/rope#future/##e#r#l#s##/answer#news/w###w#c#l#w/ail#athlete/r#e#r#i#s#e/dot#deposit 111111111111111111111111
puff#chilli/o#o#s#a#e#t/wag#whistle/d###a#r#t#m/expert#web#/r#r#m#d#r#k/#job#cousin/a#t#d#u###i/meeting#big/i#s#s#h#a#h/detect#gnat 111111111111111111111111
animals#bun/d#n#r#c#a#e/officer#get/##l#h#e###w/clay#bamboo/a#t#c#m#o#r/poetry#dusk/t###e#n#q##/ace#dracula/i#a#i#m#e#x/nor#theatre 111111111111111111111111
pick#record/a#r###a#i#r/say#gorilla/t#s#o#l###f/extra##shot/##a#l#n#e##/rule##alarm/e###p#v#t#o/library#hen/a#u#i###e#e/yogurt#prey 111111111111111111111111
steam##boot/m#y#o#h#f#o/owe#tie#few/k#b#o#l###e/error#inner/##o#c#c#o##/newly#otter/a###c#p#h#a/kin#lot#imp/e#o#e#e#n#i/dawn##rigid 111111111111111111111111
#happy#lens/g#n#i#z#l#u/out#chicken/a#i#n#p###g/liquid#feel/k#u#c#m#a#a/ever#walrus/e###f#n#a#s/pudding#cue/e#u#x#e#h#s/reed#cruel# 1111111111111111111111
#trampoline/d#u#i#b#m#v/romance#ape/a###u#y#g##/wheat##milk/e#l#e#p#n#e/read##elect/##s#s#t###t/pat#careful/i#i#a#o#i#e/technology# 1111111111111111111111
harsh#focus/a#e#e#r#o#p/buffalo#boy/i#e#d#z####/tire#seesaw/a#e#s#n#e#e/twenty#lava/####a#i#g#t/fun#through/a#u#u#i#l#e/tense#solar 111111111111111111111111
album#hippo/s#a#o#e#r#r/hot#opening/e###s#l#v#a/surfer#gain/##e#####c##/role#player/o#a#r#e###u/boxroom#beg/o#e#s#o#u#b/today#nasty 111111111111111111111111
but#balloon/o#r#a#i#t#u/grandfather/##w#g#r#e#s/golden#free/l###r#a###r/also#clumsy/s#w#o#w#e##/snowboarder/e#r#o#y#a#a/sadness#law 1111111111111111111111
cycle#pulse/a#u#n#o#i#v/masterpiece/e#t#m#p###n/ready#year#/a#r#####c#s/#odds#recap/s###m#o#o#h/temperature/i#o#l#s#n#r/rebel#title 1111111111111111111111
graph#their/r#t#e#r#a#o/enter#angel/e#i###i#e#l/dictionary#/y###n#e###p/#university/k#o#i###d#t/exist#fresh/r#s#e#a#a#o/blend#nylon 1111111111111111111111
race###used/e#a###t#l#u/cobra#event/i###v#r#e#y/photograph#/e#u#c#i#e#o/#strawberry/c#s#d#l###s/rhino#eight/o#d#s###o#e/poem###star 11111111111111111111
#revolution/u#a#p#n#c#o/scratch#end/u#l###a####/about#pack#/l#b#r#p#o#s/#fete#youth/####a###n#a/gut#coaster/a#e#l#g#e#e/skateboard# 1111111111111111111111
hoe#goggles/a#m#o#r#o#t/improve#who/r#t#s#e#e#r/dry#elderly/r#########t/excited#toe/s#a#r#a#h#l/sun#initial/e#d#a#l#e#e/royalty#fir 1111111111111111111111
strike#sour/c#e#a#a#a#a/rocky#burst/e#e#a#l###t/wrinkle#owl/d#p#####r#e/rut#insects/i###d#u#h#n/vital#plaza/e#o#e#e#r#k/rung#cradle 1111111111111111111111
#staff#user/b#h#e###h#i/opener##add/t#r###o#k#g/hamster#eye/##o#e#a#s##/hum#eclipse/a#e#n###e#v/bet##safari/i#e###l#r#l/torn#fever# 1111111111111111111111
was#coconut/h#u#r#h#i#o/explode#gap/e#e#w#r#h#i/lure#arctic/##m#h#y#i##/gravel#knew/r#r#a#p#g#r/ark#volcano/c#e#e#o#l#n/extinct#egg 1111111111111111111111
soap#asleep/e#v#m#h#r#o/above#exact/r#c#n#l####/chandelier#/h#d#####m#s/#roundabout/####e#i#t#u/steer#dried/i#w#v#e#o#i/prefer#undo 1111111111111111111111
arrive#farm/s#o#e###l#o/hibernation/##i#b#n#k#s/pint#cement/o###h#w###e/submit#over/t#o#g#p#a##/marshmallow/a#e###t#u#a/node#cheery 1111111111111111111111
slipper#cub/t#n#a#u#a#a/rod#century/i#e#e#n#l##/copy#begin#/t#e#m#r#f#k/#index#glue/##d#d#p#o#n/special#won/a#n#u#a#e#e/wit#mineral 1111111111111111111111
lab#ketchup/o#i#i#e#e#h/upset#radio/d#o#t#m#g#t/sunset#zero/p###n#d###g/each#timber/a#h#s#n#l#a/knife#group/e#n#m#h#c#h/reality#key 1111111111111111111111
##fiery#paw/l#l#l#e#i#a/image#theft/g#n#v#####e/hunger#tear/t#e#n#t#c#m/half#remote/o#####m#n#l/under#photo/s#u#a#e#m#n/ebb#merry## 1111111111111111111111
bacon#crisp/l#a#o#a#m#r/october#age/b#e#o#d#g#t/#pride#dirt/c#p#y#g#n#y/arid#local#/n#l#a#s#t#i/nil#cushion/o#a#r#i#o#c/nurse#punch 1111111111111111111111
#spray#moss/e#i#r#k#n#i/fax#opinion/f#i#u#d#o##/ocean##know/r###d#a###i/tune##comet/##i#h#c#u#h/vintage#ski/a#j#m#n#i#n/neat#stick# 111111111111111111111111
#diplomacy#/a#n#a#o#o#f/bonus#towel/b###t#i###u/exam#boast#/y#n#u#n#e#c/#stand#mash/b###l#b###i/audio#awful/d#u#c#t#a#l/#yorkshire# 111111111111111111111111
#journalist/o#u#o#r#t#o/bar#company/j###k#y#l##/exceed#mist/c#a#t#a#a#h/tiny#sponge/##d#a#p###o/calorie#fur/a#e#e#a#i#y/restaurant# 1111111111111111111111
#spark#sty#/##e#a#u#r#o/mansion#aim/a###n#d#p#e/giraffe#eel/a#o#o#r#z#e/zoo#respect/i#s#e#t###t/not#seaside/e#e#t#n#l##/#orb#adult# 11111111111111111111
rage#speech/a#r#w#e#l#e/die#hopeful/i#n#e#p###d/spa#energy#/h#d#l#r#r#n/#webcam#use/l###h#i#m#e/explain#bid/s#e#i#t#l#l/saturn#were 1111111111111111111111
television#/i#e#a#o#d#e/classic#dog/k#t#t#k###o/echo#keep##/t#e#g#t#e#b/##rare#data/s###o#f#c#n/hut#unicorn/e#w#n#l#c#e/#woodpecker 1111111111111111111111
mad#jealous/a#u#a#n#r#w/tiger#apple/######g#h#a/cup#dormant/a#r#i#a#n#e/blossom#sir/b#t#e######/arena#whale/g#c#s#o#l#a/extreme#lit 111111111111111111111111
pasta#total/i#t#r#o#o#i/pea#cowboys/e#t###a###t/#silverware/t#o#a#d#v#n/ringmaster#/i###p###r#e/portion#ail/l#i#r#e#g#s/eagle#where 1111111111111111111111
#might#apex/##c#a#j#o#y/ore#scandal/r#b#t#m###o/clever#stop/h#r#####r#h/edge#tomato/s###s#u#f#n/topping#foe/r#i#x#h#i##/aunt#stack# 1111111111111111111111
#pay#thirst/a#x#r#i#a#r/scene#motto/k###s#####p/##locksmith/t#i#u#u#v#y/wednesday##/e#####d###f/least#easel/v#d#a#n#e#y/enough#awe# 111111111111111111111111
debt#riddle/r#e###d#e#a/idea#tennis/l###c#n###y/lip#action#/##u#l#i#a##/#absent#top/e###n#y###l/parade#gala/i#u#a###i#n/canary#true 111111111111111111111111
hob##spirit/a#o###a#o#h/your#stable/##q#s#i###a/chuckle#cut/o#e#e#n#o#r/lot#lecture/l###e#e#n##/estate#atom/g#u#o###r#a/engine##yap 1111111111111111111111
##aircraft#/s#t#e#e#u#s/collect#doe/u#a#l#u#g#v/list#freeze/p###p#n###n/toffee#edit/u#a#b#c#o#e/rub#brownie/e#l#l#m#o#n/#december## 11111111111111111111
border##dig/e#e#v#s#r#r/aid#educate/v###r#n#w#w/entry#grid#/r#h#t#l#n#c/#moth#angle/c#u#i#s###r/legends#owe/i#h#g#e#f#a/put##useful 1111111111111111111111
jewel#major/o#a#o#a#a#u/cartoon#bed/k#r#m#a###e/exit#agent#/y#o#g#e#a#c/#break#push/c###m#s#g#a/hub#butcher/a#o#l#e#t#g/peace#maybe 111111111111111111111111
baby###spot/e#r#c#e#r#a/weekend#elk/a#a#l#u#s#e/rid#excuse#/e###b#a###c/#carrot#eve/m#n#i#i#l#l/yak#trouble/t#l#y#n#o#r/heel###away 1111111111111111111111
oasis#opera/l#n#i#u#l#c/drought#ear/##w#n###c#o/subway#stab/a#o#l#c#r#a/toad#artist/c#r###i#c##/hid#missing/e#e#a#i#a#u/lorry#sunny 1111111111111111111111
buy#section/i#a#p#u#m#a/nowhere#pup/##n#a######/cricket#war/o#n#e#h#e#a/bag#rainbow/######r#s##/cod#washing/o#u#e#t#t#u/tuesday#elm 11111111111111111111111111
#motorcycle/a#s#k#h#a#n/cottage#net/t#r#y#q###e/#pig#guitar/##c#f#e#o##/school#cry#/c###s#r#n#p/oil#sausage/o#a#i#s#d#g/population# 1111111111111111111111
oath#growth/b#a#j#h#i#u/variety#log/i###t#t#l##/oval#shrimp/u#d#c#m#n#a/saddle#ugly/##r#o#w###m/dye#vehicle/i#s#e#y#a#n/desert#spit 111111111111111111111111
see#lesson#/u#n#o#i#w##/badly#ranch/m#l#a#e###o/ape#lantern/r#s#####a#e/instant#ray/n###g#h#r#m/error#rhino/##a#e#e#n#o/#sphere#gin 1111111111111111111111
#dictionary/g#n#i#n#l#e/ran#success/o#e#s#e#r##/circus#stay/e###e#r###e/ripe#pencil/##i#c#v#h#l/gazelle#ago/u#z#a#a#i#w/trampoline# 1111111111111111111111
#laugh#used/s#r#r#b#t#a/pat#airport/i###p#i#p#e/nut#escape#/##e#f#k#e##/#petrol#dip/a#n#u#a###o/quality#bun/u#g#t#e#u#d/aged#bride# 1111111111111111111111
joy#dagger#/u#a#i#r#x#a/romance#pad/y###n#y#e#d/##seed#knee/s#t#r#c#s#r/tour#dome##/u#d#s#t###i/fee#octopus/f#n#f#o#i#l/#strain#tie 111111111111111111111111
#revolution/p#l#p#n#c#y/leave#ideal/u#s#n#q###o/mute#button/##i#f#e#e##/facial#trap/o###b#a#r#i/cider#react/u#a#i#i#c#y/skyscraper# 1111111111111111111111
mug#deliver/o#y#i#i#a#e/timer#fence/h###e#e#i#f/effect#ale#/r#o#t#f#l#p/#arm#banana/t#w#t#m###r/weary#outer/i#r#p#u#a#o/goddess#pot 111111111111111111111111
eye#fright#/a#n#o#n#o#t/rug#rut#who/t#l#c#o###u/heaven#gear/q#n#####m#n/undo#camera/a###l#p#r#m/kit#oar#ate/e#a#n#o#l#n/#oxygen#dot 111111111111111111111111
flesh#below/i#g#a#o#o#a/fighter#box/t#####r#s##/ease#doctor/e#u#h#w#e#e/normal#trip/##g#n#####l/hoe#gorilla/u#o#e#i#e#c/minor#metre 111111111111111111111111
issue#that#/n#a#n#a#v##/vow#victory/i###y#k#c#e/sob##always/i#e#s#e#d#t/ballet##one/l#i#l#i###r/element#mud/##v#c#c#o#a/#feet#hobby 1111111111111111111111
hoop#plenty/o#p#d#i#o#o/nothing#wag/e###s#h###a/sloth#turn#/t#w#w#h#o#f/#flea#order/s###s#u###i/leg#husband/i#e#e#e#d#g/memory#idle 111111111111111111111111
#sky#silver/e#e#t#t#i#i/daytime#sip/i###r#m#i##/travel##bit/o#l#d#s#l#i/ram##stream/##o#m#a###b/ban#eclipse/o#d#m#e#u#r/wisdom#age# 111111111111111111111111
#ship#proud/a#e#a#a#f#u/version#fib/e###n#d#i##/nil##dancer/u#e#####e#e/eating##row/##t#o#d###a/lie#burglar/o#r#l#a#a#d/waste#gown# 111111111111111111111111
maze#swamp#/u#i#g#a#a#k/support#nun/i###a#e#a#i/cobbler#get/##r#k#m#e##/sea#eyebrow/o#c#e#l###o/ark#program/k#e#e#n#u#a/#stern#omen 1111111111111111111111
pop#habitat/a#e#e#u#h#r/set#lottery/s#a#m###r##/asleep#menu/g###t#f###n/east#breath/##h###i#s#a/private#hip/i#n#c#n#e#p/pretend#say 111111111111111111111111
duck#result/e#a###a#n#i/forever#kid/e###i#l#n#y/nephew#hop#/d#l#w#b#w#c/#fax#county/s#s#a#a###g/hit#citizen/e#i#i###o#e/decade#lost 111111111111111111111111
tonic#hurt#/r#o#y#o#e#s/attempt#fit/y###b###u#a/##headlight/s#a#l#e#e#e/telescope##/u#i###p###i/cub#feather/k#u#e#r#a#o/#stew#demon 1111111111111111111111
tower#right/a#i#u#o#r#a/bug#labours/l###e#e#m#t/expert#oboe/##e#####l##/moan#shield/e#n#l#a###e/tourist#won/e#t#l#c#i#s/rusty#hence 111111111111111111111111
visitor#jog/o#i#o#a#u#e/without#son/e###k#i#t#i/lack#polite/##r#####c##/toucan#news/h#m#f#b###o/rib#thunder/o#l#e#l#i#r/woe#robbery 111111111111111111111111
fog#recover/a#a#e#i#o#u/captain#lab/t###l#e#c#y/oven##meat#/r#x#i#a#n#d/#upon##four/o#l#s#r###a/duo#evening/d#r#c#a#n#o/shelter#kin 111111111111111111111111
parsley#jaw/a#u#u#e#o#o/pan#chamber/e#n#k#s###s/rainy#truce/##n#####n##/fight#noise/e###h#i#f#l/auction#odd/s#a#n#j#r#e/tub#grammar 111111111111111111111111
crayon#both/a#n#r#b#u#u/bay#anagram/l#b#n#r###a/enough##fun/##d#e#b#r##/fry##priest/r###f#o#e#o/artwork#dew/m#a#x#e#o#e/edge#animal 111111111111111111111111
###alphabet/r#g#u#a#i#e/exact#magic/s#r#e#m###h/tall##eaten/a#i#s#r#u#o/uncle##oral/r###c#a#n#o/amber#bring/n#e#e#l#p#y/together### 11111111111111111111
fig#sleeper/a#o#k#v#r#u/mat#useless/i###l#r#p#h/lonely#fan#/y#e#####r#s/#dry#object/a#v#h#a###r/violent#bee/i#u#r#o#i#e/dustbin#bet 111111111111111111111111
catch#viper/h#r#u#e#a#h/adult#newly/r#m###i###m/mop#mistake/##e#a#o#p##/vitamin#pod/o###m###l#r/cargo#piano/a#u#t#u#u#v/lunch#badge 111111111111111111111111
today#scrap/i#i#e#w#e#i/postage#dig/##c#r#a###m/clue#bridge/l#s#####i#n/inside#wait/m###r#e#m##/bid#anxious/e#a#m#a#n#a/rumba#midst 111111111111111111111111
recipe#stag/i#u#e#h#r#a/bad#present/b###p#l#a#e/olive#inch#/n#d#r#c#l#a/#film#ocean/b#o#i#p###s/extinct#sew/a#i#t#e#a#e/rock#trader 1111111111111111111111
vet##temple/i#i#h#v#a#l/vintage#rub/i###v#n#s#o/degree##new/##e#n#t#i##/ten##grapes/u#e#g#u###l/nor#article/i#a#l#h#a#e/collar##top 111111111111111111111111
maths#cycle/a#o#p#u#y#m/tango#recap/e###o#v#l#i/#chandelier/f#a#####s#e/university#/t#r#a#t###s/ulcer#orbit/r#u#l#r#o#a/entry#mayor 1111111111111111111111
ache#effort/l#e###a#a#u/six#chicken/o#a#o#r###n/##gravy#she/s#o#s#t#i#l/men#trail##/o###l#l#e#o/outside#nib/t#a#n###c#e/hunger#rely 1111111111111111111111
###tomorrow/p#g#p#k#i#o/horse#audio/o#a#n#y#e#d/temper#grip/o###r#m###e/grab#public/r#l#s#r#e#k/again#dance/p#r#o#e#d#r/homework### 11111111111111111111
cardiac#pay/u#i#c#u#u#a/radio#comic/r###n#k#p#h/yard#pocket/##h#o#o#i##/square#snug/t#b#c#c###l/reach#hippo/a#r#i#e#e#b/web#defence 111111111111111111111111
popcorn#jab/u#e#v#a#u#a/perfect#god/i#f#r#i###l/loop#comedy/##r#c#n#x##/mammal#spot/o###n#b#l#e/dad#villain/e#u#a#u#i#s/log#strange 111111111111111111111111
fame#barber/i#i#s#j#i#o/fix#classic/t###a#r#c#k/yogurt#quay/##e#f#w#i##/vine#nettle/i#u#g#i###q/sailing#flu/i#n#f#h#o#a/treaty#seal 111111111111111111111111`.split('\n'),
};
// kept back for the daily challenge
export const DAILY = {
  easy: `tin#ace/r#u#v#x/airport/c#s#c#r/teenage/o#r#d#m/ray#owe 0000000000
cover##/l#i#e#p/unlucky/m#l#e#t/spanish/y#g#p#o/##eaten 00000000
#advice/e#o#t#n/surface/c#m#l#r/amazing/p#n#a#y/eating# 00000000
classic/a#r#u#o/bit#run/b#i#n#t/arc#awe/g#l#m#s/element 0000000000
#flower/s#o#o#e/pigment/i#####u/rooster/i#a#o#n/turkey# 0000000000
athlete/l#e#r#n/mermaid/o#####l/nowhere/d#e#y#s/sadness 0000000000
violent/e#c#l#r/hut#ago/i#o#s#u/cub#tub/l#e#i#l/earache 0000000000
#spider/##e#r#u/##round/a#h#m#e/charm##/i#p#e##/desert# 00000000
magnet#/u#i#d#d/fortune/f#a#c#f/inflate/n#f#t#a/#select 00000000
fiction/o#u#n#u/gas#sin/##h#t##/ski#ale/u#o#n#a/monster 000000000000
breathe/e#x#r#w/declare/##i#p##/lottery/e#e#z#e/goddess 0000000000
portion/i#e#m#o/glacier/##l#t##/private/o#t#t#a/payment 0000000000
war#bee/h#e#r#y/improve/s#l#t#b/teacher/l#c#e#o/eve#raw 0000000000
#spoil#/a#e#n#a/cunning/t#s#t#e/opinion/r#o#a#t/#angle# 00000000
but#map/e#r#e#r/average/r#a#n#t/deceive/e#l#n#n/dye#god 0000000000
recipe#/e#o#r#i/million/o#l#n#s/theatre/e#g#e#c/#secret 00000000
#throat/##i#s#h/visitor/i#t#r#e/promise/e#r#c##/rhythm# 00000000
dig#cup/e#r#h#i/special/k#n#m#g/trainer/o#d#e#i/pie#yam 0000000000
#shrimp/s#a#m#r/courage/h#n#g#f/outside/o#e#n#r/ladder# 00000000
lawsuit/o#h#n#i/wrinkle/##s#n##/support/i#e#w#a/partner 0000000000
pet#cap/a#o#h#e/terrier/i#n#p#f/example/n#d#e#c/too#rut 0000000000
powder#/i#e#v#c/gallery/l#c#n#g/emotion/t#m#n#e/#weight 00000000
deliver/u#i#o#o/bib#law/##r#c##/spa#art/e#r#n#r/anybody 000000000000
pit#bus/o#r#e#u/thunder/t#m#r#g/explore/r#e#o#o/yet#men 0000000000
dog#bud/e#r#u#o/playful/o#v#f#p/spinach/i#t#l#i/toy#own 0000000000`.split('\n'),
  medium: `delicate#/i#a#o#r#p/sob#rhino/c###k#b#r/oath#hear/v#o#t###i/early#bad/r#c#p#o#g/#shoelace 0100011001100111
airborne#/l#h#r#i#t/sty#cable/o#m#h###n/#legends#/e###s#r#b/boost#ail/b#w#r#m#o/#pleasant 0001110001101011
crew#rash/r#l#a#b#i/offer#out/s###t#v##/shipwreck/##n#o###n/end#ratio/a#e#k#w#c/text#monk 010001101101111010
pip#bacon/a#e#u#h#e/toast#ice/h###t#n#d/#mineral#/l#g#r###s/oil#fight/s#o#l#e#a/story#mug 010100100000110011
ski#guilt/a#n#o#s#r/final#see/e###d#u#e/#glasses#/i#e#m###a/tea#input/e#s#t#i#o/match#gym 011000000100001001
optician#/r#a#e#u#w/dog#lodge/i###l#i#e/nail#pork/a#n#w###e/ranch#tan/y#e#e#i#d/#princess 1111000110011001
cliff#shy/a#v#a#p#o/fly#ideal/e###r#l#k/#bicycle#/s#m#t###c/plaza#who/o#g#l#a#s/toe#essay 000011110011011100
relative#/a#a#e#i#o/fry#lunar/t###e#y#e/##pupil##/w#u#h###s/hello#pit/y#s#n#u#a/#remember 1111001010001000
#jog#boss/e#w#w#u#o/van#error/e#e#b###t/#crystal#/a###i#n#i/giant#gum/e#t#e#r#p/diet#dye# 100101011000100100
old##joy#/p#r#c#f#p/piece#fur/o#a#n###o/something/i###r#v#r/ton#alone/e#e#l#r#s/#own##yes 0000001011101101
lap#moral/a#a#o#i#u/tin#ought/e#d#n###e/#hallway#/s###i#h#s/thing#elk/e#l#h#a#i/pilot#dip 001000100001011110
headache#/o#n#r#o#w/pug#theme/e#e#i###b/##rocky##/a###h#e#m/cargo#ado/t#u#k#s#o/#anteater 1111000001111001
##cymbals/e#r#i#r#a/learn#cat/e#n#e###u/chef#over/t###o#i#d/rod#pasta/i#u#e#i#y/cabinet## 1001101100110111
bowl#stew/l#i#u#a#a/eaten#buy/s###k#l##/seventeen/##i#o###i/jet#wrong/a#a#n#d#h/bald#edit 011000111101011011
beg#sandy/u#u#i#u#e/swing#nil/y#d#n###l/#penalty#/e###t#o#s/pie#until/i#a#r#a#e/carve#lid 100011111011111011
arch#add#/l#i#d#o#p/ledge#eel/##e#c###u/gardening/i###i#r##/rub#viola/l#o#e#n#s/#eye#myth 000000010011111111
else#ace#/x#h#o#o#a/cheer#man/i###c#i#t/toothache/i#u#a###l/net#radio/g#e#d#i#p/#orb#idle 1100111000001010
below#bow/o#u#e#o#o/air#drive/r#e#n#l##/###pen###/##c#s#m#s/brand#ego/o#r#a#n#n/get#young 010111110100010110
pin#knot#/r#u#i#r#s/attic#bee/c###k#i#a/tame#itch/i#i#m###o/cud#amber/e#s#n#u#s/#stay#die 001100101101101011
###abbey#/s#d#u#x#a/print#peg/y#n#t#l#e/#boredom#/h#s#r#r#s/era#check/r#u#u#r#y/#graph### 01101000000011
oboe#ask#/r#a#q#a#p/ink#usual/g###a#n#a/important/n#a#t###f/apple#duo/l#e#r#u#r/#dry#team 1101010010010011
year#upon/a#g#e#a#e/known#tax/####q#c#t/#drought#/i#e#i####/spa#ready/l#c#e#l#a/echo#help 000001101000010101
##manager/o#a#e#l#e/pay#class/e###k#r#i/rich#bead/a#h#p###e/twice#fan/o#e#a#o#t/referee## 1101010101100010
sewn#elm#/e#a#c#o#r/north#one/t###a#s#p/equipment/n#n#t###i/cod#equal/e#e#r#s#e/#ark#less 0011010101101110
wed#timer/i#e#e#o#o/panel#top/e###e#t#e/#passion#/u#g#c###v/sea#opera/e#i#p#g#i/range#gin 011101001010010101`.split('\n'),
  hard: `past#speech/h#h#p#a#a#a/opening#ski/t#l#n#e#e#r/office#slid/g###h#s###r/ramp#sphere/a#e#h#a#l#s/pet#endless/h#a#r#e#c#e/yellow#stir 1111111111111111111111
cob#cut#sir/e#o#r#r#p#a/imagination/l###s#i#n##/imp#pancake/n#l#####c#l/glasses#hid/##s#t#h###e/caterpillar/o#e#i#r#i#l/war#put#toy 111111111111111111111111
him#vampire/o#a#a#e#n#a/partner#dog/e#s###m#e#l/##hug#apple/##m#r#i#e##/shade#den##/t#l#n###d#i/all#antlers/i#o#d#o#n#l/nowhere#tie 1111111111111111111111
roundabout#/e#s#r#e#n#a/awe#italian/l###v#k#c#t/letter#bog#/y#o#r#f#r#t/#cry#launch/o#n#p#b###r/flavour#ago/f#d#l#i#r#n/#motorcycle 1111111111111111111111
joy##afraid/u#e#c#i#t#a/butcher#hay/i###u###l##/lunar#event/e#u#c#x#t#o/earth#clean/##s###u###i/axe#fishing/d#r#e#e#n#h/oxygen##nut 111111111111111111111111
#ask##tail#/s#h#s#e#m#w/crystal#ash/r###r#e#g#o/extra#vain#/w#r#w#i#n#s/#tomb#sleet/w#u#e#i###o/hub#rooster/y#l#r#n#u#k/#very##egg# 1111111111111111111111
journalist#/e#s#o#e#k#b/trust#alive/##a#e#g#l#t/rule#cutlet/a###s#e###e/debate#scar/i#l#a#m#h##/scout#onion/h#w#u#s#n#o/#understand 1111111111111111111111
blouse#whip/r#r#n#d#o#o/opera#issue/w###k#s#t#t/#wheelchair/u#u#####g#y/sunglasses#/e#d#a#p###i/first#about/u#e#e#c#a#c/lady#search 1111111111111111111111
far#blossom/a#a#e#n#h#u/satchel#aid/h#t#i#y#k##/island#fete/o#e#d#s#s#a/nest#pepper/##n#l#c#e#l/spa#avocado/a#k#k#n#r#b/weekend#eve 1111111111111111111111
#user##this/w#c#a#a#i#a/air#caribou/g#e#k#t#e#c/#sweep#brie/g#d#t#p#n#r/lord#polar#/o#i#b#i#t#g/obvious#ivy/m#e#x#o#o#m/yarn##nine# 1111111111111111111111
supermarket/u#i#i#n#i#a/can#painter/c#####m#c##/era#teacher/s#d#e#l#e#e/sadness#nap/##r#n#####l/emerald#pea/l#s#g#i#i#c/masterpiece 1111111111111111111111
nightingale/e#e#u#e#l#e/timer#camel/w###k#k#o##/oyster#snap/r#a#y#w#d#a/kerb#person/##d#s#b###t/built#crash/i#n#e#a#c#e/thermometer 1111111111111111111111
prop#shape#/o#a#c#u#r#s/pat#hammock/u###a###j#y/laser#chess/a#t#g#h#c#c/trade#enter/i#r###r###a/october#lip/n#e#u#y#i#e/#trunk#tear 1111111111111111111111
estate#acre/c#e#a#c#a#n/ham#produce/o#p###s#l#r/#peg#string/c#r#####f#y/reason#fly#/i#t#p###o#s/student#wet/i#r#n#e#e#e/seek#narrow 1111111111111111111111
cygnet#used/a#o#l#p#u#o/pig#flannel/e#g###r###l/#flea#cobra/s#e#v#e#r#r/haste#load#/a###n###c#m/dracula#key/o#t#e#r#e#t/wren#sketch 111111111111111111111111
figure#wig#/i#i#e#o#m#a/sin#warning/t###a#b#t#e/#board#pain/g#f#d#p#t#t/left#blues#/o#i#v#a###k/victory#hen/e#e#w#e#o#e/#try#triple 111111111111111111111111
super#minus/n#a#i#u#e#t/octopus#too/w#i#e#e###r/blew#sunday/o#n#p#m#e#t/action#blue/r###t#t#i#l/did#arrival/e#o#t#u#e#e/ratio#error 1111111111111111111111
england#lot/a#r#r#o#o#a/stare#cruel/y#n#a#t#d#e/#add#cousin/e#f#g#r#p#t/season#few#/c#t#s#b#a#s/ashes#ankle/p#e#i#i#e#e/ear#pilgrim 1111111111111111111111
cope#slowly/a#o#g#i#o#e/motto#guess/p#t#a#h####/ice#let#mob/n#r#k#h#i#r/guy#ego#sea/####e#u#s#v/stamp#spine/e#l#e#e#n#r/theory#ugly 111111111111111111111111
lucky#hedge/a#r#a#u#r#y/brook#noise/##w###t#f#b/fin#printer/r###r#n###o/earring#jaw/e#e#v###o##/zebra#rhino/e#e#c#a#n#i/relay#petal 111111111111111111111111
#spoke#show/g#a#i###o#a/rat#dessert/a#t###c###e/press#other/e#r#h#o#o#m/fence#purse/r###e###i#l/unhappy#zoo/i#i###a#o#n/tape#spend# 1111111111111111111111
mat#seaweed/e#a#i#r#x#a/maximum#pit/o###i###l#e/revolution#/y#i#a#r#d#s/#tournament/e#l###p###o/die#shelter/g#n#e#z#u#m/extreme#bay 1111111111111111111111
sob##accent/u#a###h#l#o/gorilla#end/a###i#l#m#a/rob#gallery/##u#h#e#n##/written#two/r#l#n#g###u/old#iceberg/n#e#n###l#h/garage##kit 1111111111111111111111
wealth#both/i#l#e#r#w#o/treacle#nil/##r#h#s#e#i/extinct#rod/c###o#a###a/opt#laundry/n#o#o#r#r##/out#gravity/m#a#y#n#v#a/yell#stream 1111111111111111111111
envelope###/a#e#o#i#n#r/sit#welcome/e###e#o#t#i/#everything/c#o#####c#n/helicopter#/o#u#l#i###e/someone#wax/e#e#w#c#o#i/###internet 11111111111111111111`.split('\n'),
};
// word|plain clue|sneaky clue
export const CLUES = `abbey|Westminster building|Downton, for one
able|Having the skill|Kind of sailor
about|Roughly|On the subject of
above|Higher than|Over
absent|Not at school|Making the heart grow fonder
accent|Scottish or Welsh way of speaking|Mark on the e in cafe
account|You need one at a bank|Story told by a witness
ace|Card worth one or eleven|Serve that nobody returns
ache|Dull pain|Head’s problem, perhaps
acid|Lemon juice, for one|It turns litmus red
acorn|Oak tree’s nut|Squirrel’s winter store
acre|Area of farmland|4,840 square yards
acrobat|Circus tumbler|One flying through the air with ease
act|Part of a play|Do something, or just pretend
action|Director’s shout|It speaks louder than words
actor|Person on stage|One who takes part?
add|Work out a sum|Put in as well
adder|Britain’s venomous snake|Snake that’s good at sums?
address|Where you live|Speak to
ado|Fuss, as in “without further ...”|There was much of it about nothing
adult|Grown-up|One who’s eighteen or over
advice|Helpful suggestion|Agony aunt’s offering
aeroplane|Jumbo jet, for one|Wing commander’s craft
afraid|Scared|Like those who fear the big bad wolf
after|Later than|Before’s opposite
afternoon|Between midday and evening|Tea time
again|One more time|Encore
age|How old you are|What cheese and people both do
aged|Very old|Got on in years
agent|007, for one|Footballer’s or actor’s helper
ago|In the past|Long, long finish?
agree|Have the same opinion|See eye to eye
ahead|In front|Winning
aid|Help|First thing given to the injured
aide|Politician’s helper|Assistant
ail|Feel ill|Be under the weather
aim|Point at a target|Purpose in life
air|What we breathe|A tune that’s all around us
airborne|Flying|Like a plane after take-off
aircraft|Plane or helicopter|Carrier’s cargo
airport|Heathrow, for one|Place with a duty-free shop
ajar|Slightly open|Like a door letting in a draught
alarm|It wakes you up|What a smoke detector sounds
album|Collection of songs|Place for wedding photos
ale|Pub drink|Real one is prized by some drinkers
alert|Wide awake|On the lookout
alien|Creature from outer space|E.T., for one
alike|Very similar|Like two peas in a pod
alive|Not dead|Living
all|Everything|The whole lot
alligator|Everglades reptile|One seen later, in a rhyme
almonds|Marzipan nuts|Contents of some croissants
almost|Nearly|Not quite
alone|With nobody else|How the boy was left at home, in a Christmas film
alphabet|A to Z|It has 26 characters but no plot
also|As well|Too
always|All the time|Forever
amazing|Really wonderful|Kind of grace
amber|Middle traffic light|Fossilised tree resin
ambition|Strong wish to succeed|Macbeth’s fatal flaw
ambulance|It has a blue light and a siren|Patient’s transport
amid|In the middle of|Surrounded by
anagram|Word made by mixing up letters|Tea for eat, for example
anchor|It stops a ship drifting|Weight dropped by the navy
ancient|Very old|Like Rome and Greece
anew|Once more|From the beginning again
angel|Top of the Christmas tree|Gormley’s northern giant
anger|Rage|It makes you see red
angle|Ninety degrees, perhaps|Go fishing
angry|Very cross|Like Reginald Rose’s twelve men
animal|Dog or cat, for example|Muppets drummer
animals|Zoo residents|They went in two by two
ankle|Foot and leg joint|A sock covers it
answer|Reply to a question|What you write in these squares
ant|Insect that lives in a colony|Tiny worker at a picnic
anteater|Long-nosed insect lover|Animal that sucks up its lunch
antelope|Gazelle, for one|Fast runner that sounds like a wedding dodger
antique|Old and valuable|Roadshow’s item
antlers|Deer’s horns|What a stag has on his mind?
anxious|Worried|Ill at ease
anybody|Whoever|No one in particular
apartment|American flat|Sitcom friends’ home
ape|Gorilla or chimpanzee|Copy, like a primate
apex|Highest point|Top of a pyramid
apology|Saying sorry|What a wrongdoer might owe
appear|Come into view|Turn up
applaud|Clap|Give a hand
apple|Fruit in a crumble|It keeps the doctor away
apron|Cook’s garment|It stops the flour getting on you
aqua|Bluish-green colour|Water, to Caesar
arc|Part of a circle|Path of a ball through the air
arch|Curved part of a bridge|Marble landmark in London
archery|Sport with a bow|Robin Hood’s strong point
arctic|Polar bear’s region|Kind of monkeys in a Sheffield band
area|Length times width|It’s measured in square metres
arena|Gladiators’ place|Venue for a big concert
argue|Have a row|Put forward a case
argument|Row|It takes two to have one
aria|Opera song|Solo for a diva
arid|Very dry|Like the Sahara
ark|Noah’s boat|Ship with two of everybody
arm|Limb with an elbow|Supply with weapons
army|Soldiers’ force|It marches on its stomach
around|On all sides of|In the area
arrival|Getting there|Baby, soon after birth
arrive|Get there|Turn up
arrow|Robin Hood’s need|It points the way
art|Paintings and sculpture|It hangs around in galleries
artichoke|Vegetable with a heart|Jerusalem’s kind isn’t from Jerusalem
article|Newspaper story|The, for one
artist|Picasso, for one|Turner, for example
artwork|Painting or sculpture|Gallery piece
ash|What’s left after a fire|Tree that sounds burnt out
ashes|Fire’s remains|England and Australia’s tiny trophy
ask|Put a question|Invite
asleep|In the land of Nod|Like Goldilocks when the bears came home
astronaut|Neil Armstrong, for one|One who looks down on everybody
ate|Had dinner|Put away
athlete|Olympic competitor|Owner of an itchy foot
atlas|Book of maps|Titan who held up the sky
atom|Tiny particle|It’s split in a power station
attempt|Try|Have a crack at
attic|Room under the roof|Where the Christmas decorations live
auction|Sale with bids|Event that goes under the hammer
audio|Sound|Kind of book you listen to
aunt|Father’s sister|Agony columnist
australia|Land of koalas|Neighbours’ country
authentic|Real, not a copy|Like a real Rembrandt
autumn|Season when leaves fall|Keats’s time of mists
avenue|Tree-lined road|Fifth, for New York shoppers
average|Neither good nor bad|Kind of Joe
avid|Very keen|Like a real bookworm’s reading
avocado|Green fruit for guacamole|Toast topping for hipsters
avocados|Guacamole needs these|Bathroom suite colours, in the 1970s
award|Oscar, for example|Prize
away|Not at home|Like half of a team’s matches
awe|Great wonder|Feeling at the foot of a mountain
awful|Very bad|Dreadful
axe|Tool for chopping wood|Cut jobs
baby|Newborn child|It arrives by stork?
back|Rear|Bet on
bacon|Breakfast meat|It’s saved, or brought home
bad|Not good|Gone off
badge|Sheriff’s star|Scout’s reward
badger|Black and white woodland animal|Pester
badly|Not well|In a poor way
badminton|Sport with a shuttlecock|Horse trials, or a court game
bag|Something to carry shopping in|Claim, as a seat
baguette|Long French loaf|Stick from Paris
bail|Money to get out of jail|Top part of a wicket
baker|Bread maker|Street for Sherlock Holmes
balance|Tightrope walker’s need|Money left in the bank
balanced|Like a good diet|Like a book on a deportment pupil’s head
bald|Without hair|Like an eagle, or a worn tyre
ballet|Swan Lake, for example|Billy Elliot’s passion
balloon|Party decoration|Phileas Fogg’s film transport
bamboo|Panda’s food|Tall grass used for garden canes
ban|Forbid|Make against the rules
banana|Yellow fruit|It has a skin that people slip on
bandage|Mummy’s wrapping|First-aid box item
banner|Protest marcher’s sign|Hulk’s other half
banquet|Royal feast|Grand dinner in a Chinese restaurant
bar|Where drinks are served|Piece of soap or music
barber|Man who cuts hair|Figaro of Seville, or Sweeney Todd
bargain|Good buy|Sale shopper’s find
baseball|Babe Ruth’s game|Sport with a diamond but no ring
bat|Animal that flies at night|Cricketer’s need
bath|Tub for a wash|Roman city in Somerset
baton|Conductor’s stick|It’s passed on in a relay
bay|Where boats shelter|Leaf for the stew
bead|Part of a necklace|Drop of sweat
beak|Bird’s bill|Old word for a headmaster
bean|Runner or baked, perhaps|Jack’s magic purchase
bear|Animal like Winnie-the-Pooh|Put up with
bearded|Like Father Christmas|Like a man who’s thrown away the razor
beaver|Dam builder|Busy tree feller
because|Why? Just this|Parent’s unsatisfying answer
bed|Where you sleep|Place for flowers to lie
bedroom|Place to sleep|It’s upstairs, unless you live in a bungalow
bee|Insect that makes honey|Spelling contest
beehive|Honey bees’ home|Amy Winehouse hairstyle
beer|Pub drink|Bitter, perhaps
beetle|Ladybird, for one|Scarab, or a round German car
before|Earlier than|After’s opposite
beg|Plead|Ask, as a dog might
begin|Start|Get the ball rolling
behind|At the back of|Bottom
believe|Think something is true|What Cher asked if you did, in life after love
below|Under|Beneath
belt|It holds up trousers|Karate student’s award
bend|Curve in the road|What Uri Geller did to spoons
berry|Holly’s red fruit|Straw, rasp or goose follower
bet|Gamble|Put money on it
better|Improved|One placing money on a horse
beware|Sign near a guard dog|What to do on the Ides of March
bib|It keeps a baby’s front clean|Runner’s number holder
bicycle|It has two wheels and pedals|Daisy’s ride, made for two
bid|Offer at an auction|Try to buy
big|Large|Like brothers who watch you?
bin|Where rubbish goes|Throw out
biscuit|Digestive or custard cream|Tea dunker’s choice
bison|Shaggy American animal|What Dad said to his boy at the airport?
bit|Small piece|Part of a bridle that’s in the mouth
blanket|Warm bed cover|Wet one spoils the fun
blaze|Big fire|Mark on a horse’s face
blend|Mix together|Coffee mixture
bless|What to say after a sneeze|What the Pope might do
blew|Used a whistle|What the wolf did to the straw house
blink|Shut your eyes quickly|Lose a staring contest
blob|Shapeless drop|Bit of paint or jam
block|Lego piece|Writer’s problem
bloom|Flower|Come into flower
blossom|Spring flowers on a tree|Cherry tree’s show
blot|Ink stain|Spoil the landscape
blouse|Woman’s shirt|Top worn with a skirt
blown|Like bubbles or glass|Extinguished by the birthday boy
blue|Colour of a clear sky|Feeling down
blues|Sad music|B. B. King’s music
blur|Out-of-focus image|Result of a shaky hand
boa|Snake that squeezes|Feathery scarf
boar|Wild pig|This animal sounds dull
board|Chess need|Get on a plane
boast|Talk too proudly|What braggarts do
boat|River craft|Don’t rock it
bog|Wet, spongy ground|Peat’s place
boil|Heat water to 100 degrees|What a watched pot never does
bold|Brave|Like heavy type
bone|Part of a skeleton|Fido’s buried treasure
bonus|Extra pay|It comes after the starter on University Challenge
bookworm|Keen reader|Matilda, for one
boomerang|Aboriginal throwing stick|It’s thrown and comes back
boost|Give a lift to|Help from below
boot|Winter footwear|Where the shopping goes in the car
border|Edge of a country|Scotland and England share one
bored|With nothing to do|Fed up like a drilled plank?
boredom|Having nothing to do|What a dull lecture brings on
borrow|Use and give back|Use a neighbour’s sugar, say
boss|Person in charge|Final enemy in a video game
both|The two of them|One and the other
bottle|Milk or wine container|Genie’s home, or nerve
bottom|Lowest part|Weaver who’s given an ass’s head
bounce|What a ball does|Rubber cheque’s action
bound|Tied up|Sure to
bouquet|Bride’s bunch of flowers|Wine’s smell
bow|Front of a ship|Go down well at the end of a show
bowl|Cereal dish|Try to take a wicket
box|Cardboard container|Fight in a ring
boxroom|Small bedroom|Place for storing cartons at home?
boy|Young man|Lad
bracket|Shelf support|One of a pair (like this)
brain|It’s inside your skull|The Scarecrow’s wish
brake|It slows down a bike|Foot pedal that isn’t for going
branch|Part of a tree|High street bank office
brand|Make of product|Mark on cattle
bravery|Lion-hearted quality|What a medal is often for
bread|It makes toast|Money, in slang, or dough when cooked
break|Smash|School playtime
breakfast|Morning meal|Tiffany’s meal for Audrey
breath|It’s taken before a dive|Air that may be held or bated
breathe|Take in air|What red wine must do
breathing|In and out with the lungs|What yoga teachers tell you to focus on
breeze|Light wind|Something easily done
brew|Make tea|Beer maker’s task
bricklayer|House builder|Wall worker, one course at a time
bride|Woman in white|She’s given away on her big day
bridge|River crossing|Card game, or a nose part
brie|Soft French cheese|Wheel in the cheese shop
bright|Shining strongly|Clever
bring|Carry along|Come with
broccoli|Green vegetable like little trees|Bond film producer Cubby’s vegetable
broken|In pieces|Like Humpty Dumpty
bronze|Third place medal|Age between Stone and Iron
brook|Small stream|Put up with
broom|Witch’s vehicle|A new one sweeps clean
brother|Boy in the family|Orwell’s Big one
brow|Forehead|Top of a hill
brownie|Chocolate cake square|Young Guide, once
bubble|Soap or gum creation|Squeak’s partner
bucket|Spade’s partner on the beach|There’s a hole in it, dear Liza
bud|Flower before it opens|Something to nip things in
buffalo|Large horned animal|New York city, or a source of mozzarella
buffet|Help-yourself meal|Food carriage on a train
bug|Small insect|Fault in a program
builder|House maker|Bob, for one
built|Not made in a day, like Rome|Put up
bulb|Daffodil’s beginning|It lights up when you have an idea
bun|Hair style or sticky cake|Hot cross item
burglar|House thief|One who breaks in but not at pool
burst|Popped like a balloon|What a full bank does
bus|Double-decker, perhaps|You wait ages, then three come along
busy|Having lots to do|Like a phone line, or a bee
but|However|Word that spoils an apology
butcher|Meat seller|One of three men in a tub
buttercup|Yellow meadow flower|Princess Bride’s name
butterfly|Caterpillar’s later form|Swimming stroke with wings?
button|Shirt fastener|Benjamin who grew younger
buy|Pay for|Accept, as a story
cab|Taxi|It’s hailed in the street
cabbage|Coleslaw ingredient|Vegetable that’s often red or white
cabin|Log house|Uncle Tom’s place
cabinet|Prime minister’s team|Trophy holder
cable|TV or phone line|San Francisco car’s puller
cafe|Place for a coffee|Greasy spoon
calendar|It shows the days and months|Something to turn over on the first
calorie|Dieter’s unit|Unit counted by slimmers
camel|Animal with a hump|Ship of the desert
camera|It takes photos|It never lies, they say
camping|Holiday in a tent|It’s done carry on style
can|Metal container|Is able to
canary|Yellow songbird|Coal mine’s early warning
candlelit|Like a romantic dinner|Like dinner in a power cut
candles|They’re blown out on a birthday|Four of these, or fork handles?
candy|American sweets|It’s cotton at the American fair
cannon|Pirate ship’s gun|Billiards shot
canvas|Painter’s surface|Tent material
cap|Hat with a peak|Award for an international player
cape|Superhero’s garment|Town’s start in South Africa
captain|Ship’s leader|Hook or Kirk
car|Vehicle with four wheels|It lives in the garage
card|King or queen of hearts|Something sent at Christmas
cardboard|Box material|Stiff stuff for a cereal packet
cardiac|Of the heart|Kind of arrest without police
cardigan|Woolly with buttons|Welsh bay you can wear
careful|Taking no risks|Like one with a china vase
cargo|Ship’s load|Kind of trousers with big pockets
caribou|North American reindeer|Migrating herd animal of the Arctic
carol|Christmas song|Dickens’s festive story
carpenter|Person who works with wood|Walrus’s oyster-eating companion
carrot|Orange vegetable|Stick’s alternative
cart|Horse’s load|Don’t put it before the horse
cartoon|The Simpsons, for example|Leonardo’s preparatory drawing
carve|Cut the turkey|Make a face in a pumpkin
cash|Notes and coins|Johnny who walked the line
cat|Pet that purrs|Whiskered owner of a flap
catch|Get hold of a ball|Hidden snag
caterpillar|Butterfly’s early form|Alice’s hookah smoker
catfish|River swimmer with whiskers|One pretending to be another online
cathedral|York Minster, for one|Bishop’s seat
cauliflower|White cheese-topped vegetable|Boxer’s kind of ear
cause|Reason something happens|Effect’s partner
cave|Bat’s home|Old warning at school: teacher’s coming!
cedar|Tree of Lebanon|It gives wood that moths avoid
ceiling|Top of a room|Where Michelangelo worked on his back
celebrity|Famous person|One in the jungle, wanting to get out
celery|Crunchy green salad stalks|It’s crunched in a Bloody Mary
cell|Prison room|Battery, or part of your body
cement|Builder’s powder|Set firmly
central|In the middle|London’s red Underground line
century|A hundred years|A batsman’s ton
cereal|Cornflakes, for example|Bowlful that sounds like a story in parts
chain|Bike part|Marley’s ghostly burden
chair|Seat with a back|Person who runs the meeting
challenge|Difficult test|Anneka Rice’s task
chamber|Harry Potter’s place of secrets|Kind of music for a few players
chameleon|Lizard that changes colour|Culture Club’s karma
champagne|Bubbly drink for a wedding|Charlie’s fizz
chandelier|Fancy ceiling light|Phantom of the Opera’s falling light
channel|BBC One, for example|Water between Dover and Calais
chap|Fellow|What lips do in winter
chapter|Part of a book|Verse’s partner
character|Person in a story|Hamlet, for instance
charge|Phone battery’s need|What bulls and light brigades do
charity|Oxfam, for example|It begins at home
charm|Bracelet trinket|Goldfinches’ collective appeal
chase|Run after|Teatime quiz pursuit
chat|Friendly talk|Kind of show with a sofa
cheap|Not expensive|Sounding like a chick, but not dear
check|Make sure|King’s threat
cheddar|Popular cheese|Somerset gorge
cheek|Side of the face|Impudence
cheer|Shout of joy|Festive spirit
cheery|Bright and happy|Full of smiles
cheese|Cheddar or Brie|Photographer’s request
cheetah|Fastest land animal|Spotted sprinter
chef|Restaurant cook|One often in a stew
chemist|Place to get medicine|Marie Curie, for one
cheque|Written order to a bank|It might be blank, or bounce
cherry|Red fruit on a cocktail stick|Bakewell tart’s topping
chess|Game with a queen and pawns|Game that ends with a mate
chest|Treasure box|Where a man may go bare
chicken|Korma meat|One who’s too scared to cross the road?
chief|Leader of a tribe|Top person
chill|Relax|Something to catch in cold weather
chilli|Hot pepper|It’s served con carne
chimney|Santa’s way in|Sooty passage
chin|It’s below your mouth|Keep it up when things go wrong
china|Beijing’s country|Cups and saucers
chip|Fried piece of potato|Shoulder problem
chipper|Cheerful|Happy as a potato slicer?
chocolate|Easter egg ingredient|Willy Wonka’s product
chord|Notes played together|Three of these make a pop song, some say
chorus|Part of a song everyone sings|Birds’ dawn performance
chose|Picked|Made a decision
christmas|Time for turkey and tinsel|It comes but once a year
chuckle|Quiet laugh|Brothers who said “To me, to you”
church|Place with a steeple|Mouse’s poor home
cider|Apple drink|Somerset’s strong stuff
cinema|Popcorn seller’s place|Odeon, for instance
circuit|Racing track|Silverstone, for one
circus|Big top show|Piccadilly attraction
citizen|Person who belongs to a country|Kane’s title
city|London or Leeds|Manchester’s sky blue team
clam|Shellfish|One who won’t talk
clan|Scottish family group|Tartan wearers
clap|Applaud|Sound of thunder
class|School group|First is the comfy one on trains
classic|Pride and Prejudice, for example|Kind of old car
classroom|Teacher’s workplace|Place with desks and a whiteboard
claw|Cat’s sharp nail|Crab’s pincer
clay|Potter’s material|Court surface in Paris
clean|Not dirty|What a whistle is
clear|Easy to see through|Like crystal
clever|Smart|Like boots who’s too smart by half
cliff|Steep rock face|Dover’s white feature
climate|Usual weather of a place|It’s changing, scientists warn
climb|Go up a mountain|What ivy and Everest heroes do
climber|Mountaineer|Ivy, or Edmund Hillary
clip|Short piece of film|Paper holder
clock|Big Ben’s face|A mouse ran up it
clockwork|Wind-up toy’s insides|Burgess’s was an orange
closed|Not open|Shop door sign
cloth|Table cover|Tailor’s material
cloud|It might bring rain|Wordsworth’s lonely wanderer was like one
clover|Plant that may have four leaves|Rich cow’s lucky place, to be in
clown|Circus performer|One with a red nose, but no reindeer
club|Golfer’s need|Black suit
clue|Detective’s find|You’re reading one now
clumsy|Always dropping things|Having two left feet
coaster|Mat for a cup|Roller at a theme park
coastline|Edge of the land|Norfolk’s is wearing away
cob|Male swan|Corn’s centre
cobbler|Shoe mender|Fruity pudding for a shoe repairer
cobra|Hooded snake|Government emergency meeting that’s venomous?
cockroach|Kitchen pest|Insect said to survive anything
coconut|Hairy tropical fruit|Fairground shy prize
cod|Fish served with chips|Catch that gets battered
code|Secret writing|Programmer’s output
colander|Pasta drainer|Bowl that’s full of holes
cold|Not hot|It’s common in winter
collar|Dog’s neckwear|Kind of worker, blue or white
collect|Gather stamps, for example|What to do with £200 as you pass Go
college|Place to study after school|Part of Oxford University
colour|Red or green|Trooping event for the King
colourful|Like a rainbow|Like a parrot, or strong language
comb|Tool for tidying hair|Honey container
comedy|Funny film or play|Twelfth Night, but not Hamlet
comet|One of Santa’s reindeer|Halley’s visitor
comic|Beano or Dandy|Stand-up
company|Business|Two, but not three
compass|It points north|Orienteer’s need
concert|Live music event|Last night’s one at the Proms
conquer|Win by force|What William did in 1066
contest|Eurovision, for example|Competition
control|Remote’s purpose|Be in charge of
cook|Make dinner|Captain who sailed to Australia
cooking|What chefs do|MasterChef activity
cope|Manage in difficulty|Get by
copper|Metal in old pennies|Policeman with a bit of change
copy|Make another one the same|What a photostat is
coral|Reef material|Pinkish-orange sea growth
cord|Thick string|It ties a dressing gown
cork|Wine bottle stopper|Irish city found in a bottle
cost|Price|How much?
cosy|Warm and comfortable|Teapot’s jacket
cot|Baby’s bed|It has bars, but no beer
cottage|Small country house|Kind of cheese or pie
cotton|T-shirt material|Reel need
council|Town’s bin collectors|Local authority
counter|Tiddlywinks disc|Shop worker’s place, over which goods are sold
country|France or Spain|Dolly Parton’s music
county|Kent, for example|Cricket side like Surrey
couple|Two people together|Pair of newlyweds
courage|Cowardly Lion’s wish|Dutch kind that comes from a glass
cousin|Aunt’s child|Relative who might be once removed
cover|Book’s outside|Cricket fielder’s position
cow|Farm animal that moos|Low creature?
cowboys|Rodeo riders|Indians’ film foes, or bad builders
crab|Sideways walker|Rock pool nipper
cracking|What you do to an egg|Toast’s description, to Wallace
cradle|Baby’s rocking bed|It fell when the bough broke
crane|Building site machine|Bird that lifts heavy loads?
crash|Loud smash|Computer failure
crawl|Move on hands and knees|Front stroke
crayon|Child’s wax colouring stick|Drawing need that’s in the pink?
cream|It’s served with scones|The best part of the milk
credit|Kind of card for shopping|Praise where it’s due
crescent|Shape of a new moon|Curved street
crest|Top of a wave|Peak
crew|Ship’s workers|Eight in the Boat Race, plus a cox
cricket|Game with wickets|Chirping insect at Lord’s?
crisis|Moment of great danger|Drama’s alternative
crisp|Potato snack|Like fresh snow or a new banknote
crocodile|Nile reptile|Hook’s ticking enemy
crop|Farmer’s harvest|Cut a photo’s edges
cross|X|Angry
crossword|What you’re doing now|Clued-up person’s puzzle
crow|Large black bird|Boast like a cockerel
crown|Queen’s headgear|What Jack broke
cruel|Very unkind|Like Cinderella’s stepmother
crumble|Rhubarb pudding|Fall to pieces like a pudding
crumpet|Tea-time treat with holes|Hot buttered item for the toaster
cry|Shed tears|Wolf warning?
crystal|Kind of ball for seeing the future|Chandelier material
cub|Young lion|Junior scout
cube|Shape with six square sides|Rubik’s puzzle
cuckoo|Clock bird|One leaving eggs in others’ nests
cud|What a cow chews|It’s chewed over in a field
cue|Snooker player’s stick|Actor’s signal
cunning|Sly like a fox|Baldrick’s kind of plan
cup|Tea holder|What finalists hope to lift
cupboard|Place to keep plates|Harry Potter’s bedroom, at first
curious|Like George the monkey|Wanting to know, like the cat that was killed
currently|At the moment|As we speak
curry|Hot Indian dish|What to do to gain favour
curtain|Window covering|It falls at the end of the play
curtains|They’re drawn at night|The end, in slang
curve|Bend|What banknotes, balls and bananas do
cushion|Sofa’s soft item|Snooker table’s edge
custard|Yellow pudding sauce|Cream biscuit filling
cut|Use scissors|Director’s shout
cutlet|Lamb chop|Small piece of meat for the grill
cycle|Ride a bike|The four seasons, for instance
cyclist|Tour de France rider|Chris Hoy, for one
cygnet|Baby swan|Young bird that sounds like a ring
cymbals|Crashing pair in the percussion section|Percussionist’s plates
dachshund|Sausage dog|Low German barker
dad|Father|Pop
daffodil|Yellow spring flower|Welsh emblem that isn’t a leek
dagger|Macbeth’s vision|Cloak’s partner
daily|Every day|Like most newspapers
dam|Beaver’s building|It holds back the water
damage|Harm|Cost, jokingly
damp|Slightly wet|It rises in old houses
damson|Small, dark plum|Fruit for a gin or jam
dance|Waltz or tango|It’s done strictly on Saturday nights
dancer|Reindeer after Dasher|Darcey Bussell, for one
dandelion|Weed with a fluffy clock|Burdock’s partner in a drink
dangerous|Not safe|Like Michael Jackson’s 1991 album
dark|Without light|Kind of horse nobody expected to win
darling|Dear|Wendy’s surname
data|Information in a computer|Facts and figures
date|Day of the month|Romantic meeting with a sticky fruit
daughter|Female child|Cordelia, to Lear
dawn|Start of the day|When the sun comes up
day|Twenty-four hours|It breaks every morning
daytime|When the sun is up|When homes go under the hammer on TV
deal|Give out cards|Business agreement
dear|Expensive|Letter opener
debate|Formal argument|What MPs do in the House
debt|Money owed|It’s paid off
decade|Ten years|The Eighties, for one
decay|Rot|Tooth’s trouble
deceive|Trick|What we practise when we weave a tangled web
december|Advent month|Twelfth of the year
declare|Say to customs officers|End a cricket innings early
deep|Not shallow|Beauty is only skin this
deer|Bambi, for one|Rudolph or Dasher
defeat|Beat in battle|Napoleon’s result at Waterloo
defence|Goalkeeper’s area|Lawyer’s side
defend|Protect from attack|What a goalkeeper and a barrister do
degree|University award|A 360th part of a circle
delay|Train passenger’s annoyance|Put off
delicate|Easily broken|Like fine china
deliver|Do a postman’s job|Bring a baby into the world
demon|Evil spirit|One exorcised
den|Fox’s home|Where a lion relaxes
dense|Thick|Hard to see through, or slow to understand
dentist|One who looks at teeth|One who’s always looking down in the mouth
deposit|Pay into the bank|House buyer’s first payment
depth|How deep something is|Pool sign’s information
desert|Sahara, for one|Leave, as one might a sinking ship
desktop|Kind of computer|Computer’s icon place
dessert|Pudding|It’s eaten with a small spoon
detect|Find out like Sherlock|Notice
detective|Sherlock Holmes, for one|One following leads
dew|Water on the morning grass|Drops overnight
diamond|Engagement ring stone|Sixty-year jubilee
dictionary|Book of words and meanings|Where Friday comes before Thursday
did|Carried out|Performed
die|Cube with spots|It’s cast when there’s no going back
diet|Eating plan|It starts tomorrow
dig|Use a spade|Archaeologist’s project
digit|Any number from 0 to 9|Finger or toe
diner|American roadside restaurant|One eating out
dinghy|Small rubber boat|Little boat that’s inflatable
dinner|Evening meal|What Christmas crackers are pulled at
dinosaur|Diplodocus, for one|Jurassic Park resident
dip|Quick swim|Houmous, for example
diplomacy|Ambassador’s skill|Tact between nations
direct|Make a film|Straight, without changing trains
direction|North or south|One in front of Harry Styles’s band
dirt|Soil or grime|Gossip dug up on somebody
disaster|Titanic’s sinking, for one|A triumph’s opposite, to Kipling
disc|Frisbee’s shape|One may slip in your back
discover|Find for the first time|What Columbus did in 1492
discovery|Finding something new|Captain Scott’s ship in Dundee
discuss|Talk about|Kick a subject around
disease|Measles or mumps|Illness
dishwasher|It cleans plates|Kitchen machine that saves a sinkful
display|Fireworks event|Shop window arrangement
distance|How far it is|Miles, perhaps
disturb|Hotel door sign: do not ...|Interrupt the peace
ditch|Trench beside a road|Get rid of
dive|Go into water head first|Fake a foul
doctor|Surgery worker|Foster, who went to Gloucester
doe|Female deer|A deer, a female deer, in song
dog|Pet that barks|Follow closely
dole|Money for the jobless|Hand, with “out”
doll|Barbie, for one|One of a nest in Russia
dollar|American money|A hundred cents
dolphin|Clever, clicking sea animal|Flipper, for one
dome|Top of St Paul’s|Millennium landmark at Greenwich
dominoes|Game with spotted tiles|They fall in a line
donor|Giver of blood|Blood bank’s visitor
door|Way into a room|Something to open on an Advent calendar
doorway|Entrance|Mistletoe’s place
dormant|Sleeping, like a volcano|Not extinct, but quiet for now
dot|Small round mark|It’s on every i
dough|It’s kneaded by a baker|Money that needs to rise?
dracula|Vampire count|Whitby visitor of 1897
draft|First version|Early attempt at a letter
drag|Pull along the ground|Boring thing to dress up in?
dragon|St George’s enemy|Business investor in a den
drain|Water goes down it|Brain loss for a country
drama|Play|Hamlet or a crisis
drawer|Place for cutlery|Picture maker in a desk?
drawing|Picture done in pencil|Artist’s or dentist’s work
dream|What you see in your sleep|Martin Luther King had one
dress|Party garment|Do this to a salad or a wound
dried|Like raisins|Wiped the dishes
drift|Pile of snow|Float along
drill|Dentist’s tool|Soldiers’ marching practice
drive|Be behind the wheel|First shot of a golf hole
driver|Taxi worker|Golf club for the first shot
drought|Long time without rain|Cause of a hosepipe ban
drove|Was at the wheel|Herd of cattle
drum|Instrument you hit|It’s beaten but never loses
drummer|Ringo Starr, for one|One keeping the beat
dry|Not wet|Like some wine and some humour
dual|Kind of carriageway|Having two parts
dub|Give a film a new soundtrack|Make a knight of
duck|Pond bird|Score of nought
duckling|Baby pond bird|It was ugly, until it grew up
due|Expected|Like a baby or a library book
duel|Fight with pistols at dawn|One on one
duet|Song for two|Pair’s number
dug|Turned the soil|Went looking for treasure, perhaps
dungeon|Castle’s underground prison|Dragon’s lair, in a role-playing game
duo|Pair of performers|A couple in concert
dusk|Time when it gets dark|Evening’s beginning
dustbin|Rubbish container|Fox’s midnight restaurant
duty|Something you must do|Tax you don’t pay at the airport shop
dwarf|Dopey or Doc|Kind of star or planet that’s small
dye|Change the colour of hair|Something to fix the roots?
each|Every one|Apiece
eager|Very keen|Like a beaver
eagle|Golden bird of prey|Two under par
ear|It hears|Head of corn
earache|Pain in the side of the head|Grommet wearer’s problem
earl|Tea type, with Grey|Nobleman
earlobe|Place for a stud|Part that hangs around the lugs
early|Before time|When the bird gets the worm
earn|Make money|Deserve
earring|Pirate’s jewellery|Hoop for one side of the head
earth|Our planet|Fox’s hole
earthquake|Shaking of the ground|Richter scale event
ease|Lack of difficulty|Soldier stands at it
easel|Artist’s stand|Weasel that’s lost its head, for a painter
east|Where the sun rises|Right on the map
easy|Not hard|As ABC, or as pie
eat|Have a meal|What you do with humble pie
eaten|Swallowed|Like a finished meal
eating|Having lunch|What proves the pudding
ebb|Flow back, like the tide|Go out to sea
echo|Sound that comes back|Cave’s answer
eclipse|Moon blocking the sun|Total one leaves us in the dark
economy|Cheap seats on a plane|Chancellor’s concern
edge|Side of a cliff|Slight advantage
edit|Change a piece of writing|Cut some scenes
editor|Newspaper boss|One in charge of the Times
educate|Teach|What Rita wanted a teacher to do
education|What schools give you|Blair’s word, said three times
eel|Long, slippery fish|Slimy swimmer
effect|Result|Cause’s partner
effort|Hard work|What A is for, kindly
egg|Hen’s product|It may be poached without breaking the law
ego|Sense of self-importance|Big head’s problem
eight|Legs on a spider|Rowing crew
elastic|Kind of band that stretches|Stretchy stuff in a waistband
elbow|Arm joint|Nudge in a crowd
elder|Older of two|Tree for cordial flowers
elderly|Quite old|Entitled to a bus pass
elect|Choose by voting|Put in office
electric|Kind of guitar or car|Like Hendrix’s guitar
electrician|Fuse fixer|Bright spark on a building site
element|Hydrogen or gold|Earth, wind or fire
elephant|Jumbo, for one|One who never forgets
eleven|Number in a football team|Legs, to a bingo caller
eleventh|Kind of hour, just before it’s too late|Like November’s place in the year
elf|Father Christmas’s helper|Shoemaker’s secret assistant
elk|Large deer|Antlered northerner
elm|Tall tree|Tree that suffered from a Dutch disease
else|Otherwise|“Or ...!” (a threat)
emerald|Green jewel|Colour of the Oz city
emotion|Joy or anger|Inside Out character
emperor|Large kind of penguin|One in new clothes
empire|Star Wars side that strikes back|Roman lands
empty|With nothing inside|Like Mother Hubbard’s cupboard
end|Finish|The last thing you see at the cinema
endless|Going on for ever|Like Diana Ross and Lionel Richie’s love
enemy|One on the other side|Friend’s opposite
energy|Power to do things|E, in Einstein’s equation
engine|Train’s front|What’s under the bonnet
england|Three Lions country|Its patron saint is George
enjoy|Take pleasure in|Waiter’s word with the food
enough|As much as you need|As good as a feast
enquire|Ask for information|“... within” (shop window notice)
enter|Go in|Computer key for coming in
entry|Way in|Competition form
envelope|Letter’s cover|It needs licking before posting
envy|Feeling jealous|It makes you green
epic|Very long film or poem|Ben-Hur or The Odyssey
equal|The same in value|Like all of Orwell’s animals, though some are more so
equipment|Tools for the job|Climber’s ropes and boots
era|Long period of history|Time of note
error|Mistake|Trial’s partner
escape|Get out of prison|Computer key to get away
essay|Student’s written work|Orwell’s or Lamb’s short piece
estate|Kind of agent selling houses|Council housing, or a long car
estimate|Rough guess|Builder’s likely price
ethics|What’s right and wrong|Moral code
eve|Day before a holiday|Adam’s partner
even|Like two, four and six|Flat
evening|Time before night|Making flat, or dusk
event|Happening|Hurdles or high jump
ever|At any time|How stories end: happily this after
every|Each and all|“... little helps”
everybody|All people|REM say they hurt
everything|The whole lot|Hitchhiker’s answer: life, the universe and this
evil|Very wicked|Money’s the root of it
ewe|Female sheep|Ram’s mate
exact|Precise|Right to the last detail
exam|School test|GCSE, perhaps
example|Something that shows what you mean|It’s set by a good parent
exceed|Go over the limit|Go beyond
excellent|Really good|Like Bill and Ted’s adventure
excited|Like a child on Christmas Eve|Unable to sleep for looking forward
exciting|Thrilling|Like a cliffhanger
excuse|Homework eater’s story|The dog ate my homework, for instance
exist|Be|What unicorns don’t do
exit|Way out|Follow the green running man to it
expense|Cost|Claim made by a travelling worker
expert|Person who knows a lot|Master of a subject
explain|Make clear|What a teacher has to do
explode|Go off with a bang|What dynamite does
explore|Do what Columbus did|What Dora loves to do
explorer|Scott, for one|Dora, to children
extinct|Like the dinosaurs|Like the dodo
extra|More than needed|Leg bye, in cricket
extreme|Very great|Kind of sport for thrill seekers
eye|It sees|Part of a needle or a storm
eyebrow|Hair above the eye|It’s raised in surprise
fable|Aesop’s story|Tale of a hare and tortoise
fabric|Cotton or silk|What dressmakers cut
facial|Beauty salon treatment|Kind of hair on a chin
factor|Six, to twelve|Sun cream’s number
factory|Place where things are made|Willy Wonka’s place
fade|Lose colour|Go like old jeans
failure|Not a success|Heart or power trouble
fair|Place with rides and candyfloss|Just and blonde
fairytale|Cinderella, for example|New York Christmas song for the Pogues
false|Not true|Like some teeth
fame|Being well known|It lasts fifteen minutes, said Warhol
family|Mum, dad and the kids|Christmas gathering
famous|Known by everyone|Enid Blyton’s Five
fan|Keen supporter|Cooler follower
far|A long way off|Partner of wide
farm|Place with cows and crops|Old MacDonald’s property
fashion|Vogue’s subject|What the catwalk shows
fat|Butter or lard|It gets chewed in a chat
fate|What will happen to you|Destiny
fawn|Young deer|Light brown baby
fax|Old way to send a page by phone|Office machine that’s had its day
fear|Being very afraid|Spiders cause it for some
feast|Huge meal|Christmas dinner
feather|Part of a bird’s wing|Pillow stuffing
february|Shortest month|It gets an extra day every four years
fee|Payment for a service|What the giant said before fi
feed|Give food to|Social media scroller’s view
feel|Touch|Have an emotion
feeling|Emotion|Boston’s was more than this
feet|You put socks on them|Three in a yard
fell|Took a tumble|Lake District hill
fence|Garden boundary|Stolen goods dealer
ferry|Boat across the Channel|Cross the Mersey on it, in song
fete|Village event with a tombola|Vicar’s fund-raiser
fever|High temperature|What Peggy Lee sang she had
few|Not many|A small number
fib|Small lie|Tell a white one
fibre|It’s in wholemeal bread|Fast broadband’s need
fiction|Made-up stories|Truth is stranger than it
fiddle|Violin|Nero played while Rome burned
fiery|Hot, like a dragon’s breath|Like Welsh dragons and quick tempers
fifteen|Number in a rugby union team|Quarter past, in minutes
fifty|Half a hundred|Batsman’s half-century
fig|Fruit with lots of seeds|Its leaf made the first underwear
fight|Boxing match|What the Lion and the Unicorn did
fighter|Boxer|Spitfire, for one
figure|Number|Skating style
file|Folder in a computer|Prisoner’s favourite cake filling
film|What you see at the cinema|Thin layer
fin|Part of a fish|Shark’s warning sign
final|Last match in a cup|Kind of whistle or straw
finally|At last|Newsreader’s word for the last story
fir|Tree with cones|Evergreen that sounds like an animal’s coat
fireplace|Stockings hang by it at Christmas|Hearth
fireworks|November the fifth display|They go up with a bang
first|Gold medal position|What the early bird comes
fisherman|One with a rod and net|St Peter, by trade
fishing|Angler’s hobby|It’s gone with a rod
fist|Closed hand|Rock, in the playground game
fit|In good shape|Be the right size
fix|Mend|Awkward situation
flag|Union Jack, for example|Get tired
flannel|Bathroom face cloth|Pyjama material, or waffle
flap|Bird’s wing movement|Cat’s front door
flash|Lightning’s light|Camera feature
flat|Apartment|Like day-old lemonade
flavour|Strawberry or vanilla|Crisp packet word
flea|Tiny jumping insect|It might make a pet itch
fleet|Group of ships|Street once full of newspapers
flesh|Peach’s soft part|Pound owed to Shylock
flew|Went by plane|Passed quickly, like time
flex|Show off a muscle|Kettle’s wire
flock|Group of sheep|Birds of a feather do it
flour|Bread ingredient|It blooms, by the sound of it, in a bakery
flower|Rose or lily|River, to a crossword setter
flu|Winter illness|Bug you’d rather not catch
fluid|Liquid|Correction stuff
fly|Travel by plane|Unwelcome visitor to the soup
focus|Make a picture sharp|Camera setting
foe|Enemy|Friend’s opposite number
fog|Thick mist|It makes ships sound their horns
folder|Place for documents|Origami artist?
football|Match of the Day’s sport|It’s coming home, say fans
force|Newton’s subject|May it be with you
forecast|What the weather presenter gives|It’s shipping, on Radio 4
foreign|From another country|Kind of office in Whitehall
forest|Place with lots of trees|Sherwood, for one
forever|Always|How diamonds last
forge|Blacksmith’s workshop|Make fake money
forth|Back’s partner|Scottish river with a painted bridge
fortune|Teller’s subject|It favours the brave
forward|Towards the front|Striker in football
fossil|Dinosaur remains|Ammonite found at Lyme Regis
four|Number of seasons|Ball that reaches the boundary along the ground
fox|Red animal with a bushy tail|Baffle
frame|Picture’s border|Snooker unit
free|Costing nothing|Like a bird
freedom|Prisoner’s dream|Mandela’s long walk was to this
freeze|Turn to ice|Police officer’s shout
freezer|Place for fish fingers|Ice cream’s home
fresh|Just picked|Like the Prince of Bel-Air
fridge|Place to keep milk cold|Holiday magnet’s place
friend|Pal|Joey or Chandler
fright|Sudden scare|Boo’s result
frog|Tadpole, later|Something kissed in hope of a prince
front|Opposite of the back|Warm or cold weather feature
frozen|Like peas in a bag|Elsa’s film
fry|Cook in oil|Young fish in hot fat?
fudge|Soft, sweet treat|Avoid giving a clear answer
fun|Enjoyment|Kind of fair
fur|A cat’s coat|What gets stroked the right way
furniture|Tables and chairs|IKEA’s flat-packed stuff
future|Time to come|Marty McFly goes back to it
gain|Win or get|There’s none without pain
gala|Swimming event|Red apple for a celebration
gallery|Place to see paintings|The Tate, for one
gallop|Horse’s fastest pace|Go flat out at Aintree
gamble|Bet|Take a chance
gangster|Al Capone, for one|Mob member
gap|Space between things|Mind it on the platform
garage|Place for a car|Kind of band, or dance music
gardening|Monty Don’s hobby|Hobby with a lot of plots
garlic|Vampires hate it|Bread flavouring
gas|Hydrogen or oxygen|It’s cooking in some kitchens
gate|Way into a field|Where you board a plane
gazelle|Fast, graceful antelope|Cheetah’s lunch, if she’s unlucky
gear|One of five in a car, perhaps|Kit
gem|Jewel|Ruby, for one
general|Army officer|Kind of knowledge or election
genie|Magic lamp’s owner|One who’s hard to get back in the bottle
genuine|Real|Like the real McCoy
get|Receive|Fetch
giant|Very tall person|One at the top of the beanstalk
gift|Birthday present|Horse that shouldn’t be looked in the mouth
gigantic|Enormous|Like the BFG
gin|Drink served with tonic|Mother’s ruin
ginger|Kind of nut or beer|Fred Astaire’s dancing partner
giraffe|Animal with a very long neck|One who sticks its neck out
girl|Young woman|Guide, traditionally
glacier|Slow river of ice|Titanic’s enemy came from one
glad|Pleased|Happy
glare|Angry stare|What sunglasses stop
glass|Window material|Cinderella’s slipper material
glasses|Harry Potter’s eyewear|Spectacles
globe|Round map of the world|Shakespeare’s theatre
gloomy|Dark and miserable|Like Eeyore
glove|Hand warmer|Boxer’s need, or wicketkeeper’s
glue|Sticky stuff|It keeps things together
gnat|Tiny biting insect|Small fly with a silent start
goal|Football score|Aim of a striker
goalkeeper|Player who can use his hands|One picking the ball out of the net
goat|Animal with horns and a beard|Gruff character on the bridge
god|Zeus, for example|Thor or Mars
goddess|Venus or Athena|Diana, for one
goggles|Swimmer’s eyewear|Watches with wide eyes
golden|Like a retriever or a syrup|Kind of wedding after fifty years
goldsmith|Jewellery maker|One working with bullion
gone|No longer here|Sold for the last time: going, going ...
goodbye|Parting word|Hello, to those who are leaving?
goose|Christmas bird|It lays golden eggs for the giant
gorilla|Largest ape|King Kong, for one
gossip|Chat about others|Over-the-fence news
got|Received|Understood, as a joke
gown|Long dress|Graduate’s garment
grab|Take suddenly|Snatch
grace|Prayer before a meal|What Tuesday’s child is full of
grade|Exam result|A or B
grain|Wheat or barley|Tiny amount of sand
gram|Tiny weight|Thousandth part of a bag of sugar
grammar|School subject for sentences|Kind of school with an entrance test
gran|Mum’s mum|Red Riding Hood visited hers
granary|Kind of brown bread|Corn store
grandfather|Dad’s dad|Tall kind of clock
grape|Fruit that makes wine|One of a bunch
grapefruit|Large, sour breakfast citrus|It’s cut in half and has nothing to do with wine
grapes|Fruit for hospital visitors|Sour ones are for bad losers
graph|Maths chart|Line drawing with axes
grass|Lawn material|It’s greener on the other side
grateful|Thankful|Like the Dead, for rock fans
grave|Very serious|Where the bodies are buried
gravel|Small stones on a drive|Formula One track’s trap
gravity|It makes things fall|Newton’s discovery, with an apple
gravy|Sunday roast sauce|It’s poured from a boat
great|Fantastic|Kind of white shark
greed|King Midas’s fault|Wanting too much
greedy|Wanting more than your share|Like Augustus Gloop
green|Colour of grass|Hole’s place on a golf course
greenfly|Pest on the roses|Ladybird’s lunch
grenade|Weapon with a pin|Holy hand weapon at Antioch, for Monty Python
grew|Got taller|Sprang up
grey|Colour of an elephant|Neither black nor white
grid|Crossword pattern|You’re filling one in
grin|Broad smile|What the Cheshire Cat left behind
grip|Hold tightly|Get one on yourself
grizzly|Big brown bear|Grey bear that sounds gruesome
grocer|Fruit and veg seller|Thatcher’s father, for one
groom|Man at a wedding|Brush a horse
ground|Football stadium|Like coffee, or teenagers in trouble
group|Set of people|Band
grow|Get bigger|What Alice did after the cake
grown|Got bigger|No longer little
growth|Getting bigger|Teenager’s spurt
grumble|Complain|Tummy’s hungry sound
guess|Try to answer without knowing|One of twenty, perhaps
guest|Hotel visitor|One who stays, or appears on a chat show
guide|Tourist’s helper|Kind of dog that leads
guilt|Bad feeling after doing wrong|What a jury may find
guitar|Rock star’s instrument|It gently weeps, in a Beatles song
gum|Something to chew|Teeth stick out of it
guru|Wise teacher|Expert in a Himalayan retreat
gut|Clean a fish|It gives you a feeling
gutter|Rainwater pipe|Bowling lane’s edge
guy|He’s burnt on Bonfire Night|Fellow who’s fired in November
gym|Place to work out|Class with ropes and bars
habit|Nail biting, for one|Nun’s outfit
habitat|Animal’s natural home|Conran’s furniture shop
hair|It’s cut at the barber’s|There’s none on a billiard ball
haircut|Short back and sides, for one|Samson’s undoing
hairdresser|Salon worker|One who makes the cut
half|Fifty per cent|Small order at the pub
halibut|Large flatfish|It might be battered at the chip shop
halloween|Trick or treat night|Last night of October
hallway|Passage inside a front door|Coats and shoes place
ham|Meat from a pig|Overact
hamburger|Fast food in a bun|German city dweller in a bun?
hammer|Nail hitter|Thor’s weapon
hammock|Bed between two trees|Sailor’s swinging bed
hamster|Pet that stores food in its cheeks|One getting nowhere on a wheel
handbag|It holds a purse and lipstick|Lady Bracknell’s exclamation
handle|Door part|Cope with
hanger|Wardrobe item|Shirt’s wooden shoulders
happy|Full of joy|A dwarf who smiles a lot
harsh|Severe|Cruelly strict
harvest|Gather in the crops|Festival with tins of food
haste|Hurry|More of this means less speed
hat|It goes on your head|Trick for three goals
hatch|Come out of an egg|Ship’s opening that goes with batten
haunt|Visit like a ghost|Favourite place to hang out
haunted|Like a house with ghosts|Like Miss Havisham, by her past
haven|Safe place|Port in a storm
hay|Dried grass|Make it while the sun shines
haze|Heat’s blurry effect|Summer’s thin mist
hazel|Nut tree|Greenish-brown eye colour
head|Top of the body|School leader
headache|Reason to take an aspirin|What a hangover brings
headlight|Car’s front beam|What a rabbit is caught in
heap|Untidy pile|Compost in the garden
hear|Use your ears|What one wise monkey won’t do
heart|It pumps blood|Red card symbol
heather|Purple moorland plant|Lucky plant for a Scot
heaven|Where angels live|Seventh, for the blissful
heavily|How rain may fall|With great weight
hedge|Garden wall of leaves|Hog’s front part?
hedgehog|Prickly garden animal|Mrs Tiggy-Winkle, for one
heel|Back of the foot|Achilles’ weak spot
height|How tall something is|Theme park ride restriction
held|Gripped|Had in one’s arms
helicopter|It has a spinning blade on top|Chopper
hello|Greeting|Is it me you’re looking for?
helmet|Cyclist’s need|Darth Vader’s headgear
help|Cry from someone in trouble|The Beatles needed somebody
hen|Farmyard bird|Layer
hence|For this reason|Away from here, long ago
her|That woman|Not his
herb|Mint or basil|Thyme, but not time
herbal|Kind of tea|Like some remedies
here|In this place|Answer to the register
hero|Brave person|Robin Hood, to the poor
heron|Long-legged fishing bird|Grey fish thief at the garden pond
hexagon|Shape with six sides|Honeycomb cell’s shape
hibernation|A bear’s winter sleep|Dormouse’s long rest
hid|Kept out of sight|Didn’t want to be found
hidden|Out of sight|Like buried treasure
hide|Keep out of sight|Bird-watcher’s hut
high|Like a mountain|Kind of tea, chair or street
highway|American main road|Dylan’s was number 61
him|That man|Not her
hinge|Door part|It lets a gate swing
hip|Joint at the top of the leg|Partner of hooray
hippo|Muddy river animal|Hungry one in a marble-eating game
history|Subject about the past|It repeats itself, they say
hit|Strike|Chart success
hob|Top of the cooker|Pans sit here
hobby|Stamp collecting, for example|Spare time interest, or a small falcon
hoe|Weeding tool|Garden implement for the bed
holiday|Time off work|What Cliff Richard’s summer bus was for
home|Where you live|There’s no place like it, said Dorothy
homework|What pupils take away to do|What the dog ate
honest|Always truthful|Like Abe
honey|Pooh’s favourite food|Hive’s produce
honeybee|Pollen collector|Hive member
honeymoon|Trip after a wedding|Newlyweds’ getaway
hoof|Horse’s foot|It needs a shoe
hoop|Croquet ring|It’s twirled round the waist
hop|Jump on one leg|Beer flavouring
hope|Faith and charity’s partner|It springs eternal
hopeful|Looking on the bright side|Expecting the best
horizon|Where the sky meets the sea|It gets no nearer as you sail to it
horse|Animal with a mane|Stable occupant
hospital|Doctors and nurses work here|Casualty’s place
hostage|Kidnapper’s prisoner|One held for ransom
hot|Like the sun|Tap label
hotel|Place to stay on holiday|H on a radio, or on a Monopoly board
house|Semi or bungalow|Bingo winner’s cry
how|In what way|“... do you do?”
hub|Centre of a wheel|Where flights connect
hug|Cuddle|Tight squeeze between friends
hum|Sing with closed lips|Sound of a fridge
human|Person|“To err is ...”
humid|Hot and damp|Like a rainforest
hundred|Ten times ten|Acre Wood’s number
hunger|Need for food|Kind of games for Katniss
hungry|Ready for lunch|Like Eric Carle’s caterpillar
hunting|Lion’s way of getting food|What Elmer Fudd does to wabbits
hurry|Go faster|Get a move on
hurt|In pain|Kind of feelings
husband|Married man|Wilde’s was ideal
hush|Be quiet|Kind of money that buys silence
hut|Small wooden building|Home from home on the beach
ice|Frozen water|Decorate a cake
iceberg|Titanic’s problem|Kind of lettuce that’s mostly under water?
icon|Picture on a computer screen|Tap one to open an app
idea|Thought|Light bulb moment
ideal|Perfect|Like Wilde’s husband
identity|Who you are|Bourne’s concern
idiotic|Very foolish|Like a village fool
idle|Lazy|Like a parked car with its engine running
igloo|Snow house|Cold home with no corners
ill|Not well|Under the doctor
image|Picture|It’s reflected in a mirror
imagination|Making things up in your head|Band whose hit was Just an Illusion
imagine|Picture in your mind|John Lennon’s plea for peace
imitate|Copy|Do as a parrot does
imp|Naughty little spirit|Mischief maker
important|Really mattering|Like VIPs, in the middle
improve|Get better|What practice helps you do
inch|Twelfth of a foot|Move very slowly
independent|Not needing help|Like the USA since 1776
index|Pages at the back of a book|Finger for pointing
inflate|Blow up a tyre|Pump up
initial|First letter of a name|J in J. K. Rowling
ink|It’s in a pen|Squid’s defence
inn|Old pub|There was no room here at Christmas
inner|Opposite of outer|Dartboard’s ring or a tyre’s tube
innocent|Not guilty|Like one until proven guilty
input|Type into a computer|Contribution to a discussion
insect|Ant or fly|Six-legged creature
insects|Ants and beetles|Bug hotel guests
inside|Not out in the rain|Where Jonah was, with the whale
insomniac|Person who can’t sleep|One counting sheep in vain
instant|Kind of coffee|Karma’s kind, for Lennon
internet|Emails travel on it|World wide web’s home
into|Towards the inside of|Keen on
invisible|Impossible to see|Like H. G. Wells’s man
invited|Asked to a party|Like a vampire who may come in
iris|Coloured part of the eye|Van Gogh’s purple flower
iron|Metal that rusts|Press a shirt with a golf club?
irony|Saying the opposite of what you mean|Rain on your wedding day, sang Alanis
island|Crusoe’s place|Place for a desert DJ’s eight discs
isle|Wight or Man|Land that sounds like a church passage
issue|One copy of a magazine|Problem
italian|From Rome|Like pizza, or Michael Caine’s job
itch|Need to scratch|It arrives after seven years
item|Thing on a list|Couple who are going out
ivory|Elephant’s tusk material|Ebony’s partner in harmony
ivy|Climbing evergreen|The holly’s companion
jab|Injection|Quick punch in the arm
jam|Scone topping|Traffic problem
january|First month|Time for resolutions
jar|Glass container|Grate on, or a place for pickles
jaw|Bone that holds your teeth|It drops when you’re amazed
jazz|Louis Armstrong’s music|New Orleans sound
jealous|Green-eyed|Like Othello
jerk|Pull suddenly|Clean follower in weightlifting
jet|Fast plane|As black as this
jewel|Diamond, for example|Precious thing in the crown
job|Paid work|Post
jockey|Racehorse rider|Frankie Dettori, for one
jog|Run slowly|Nudge a memory
joint|Knee or elbow|Sunday roast
journalist|Newspaper writer|Clark Kent, for one
journey|Trip|Don’t Stop Believin’ band
joy|Great happiness|It came to the world, in a carol
jubilee|Queen’s celebration|Silver London Tube line
jug|Milk container|Pourer for Pimm’s
jumbo|Extra large|Big jet
jump|Leap|What to do at a sudden noise
jury|Twelve people in court|They have conviction, sometimes
just|Fair|Only a moment ago
justice|What courts should give|She’s blindfolded with scales
kangaroo|Australian jumper|Kind of court for an Aussie?
kayak|Inuit hunter’s boat|Canoe that’s the same going backwards
kebab|Meat on a stick|Late-night takeaway
keen|Eager|Like mustard
keep|Hold on to|Strongest part of a castle
kennel|Dog’s house|Rover’s return?
kept|Didn’t give away|Like a promise that wasn’t broken
kerb|Edge of the pavement|Learner’s parking hazard
ketchup|Red sauce for chips|It sounds like you should run faster in tomatoes
kettle|It’s put on for tea|The pot called it black
key|It opens a lock|It might be under the doormat
keyhole|Spy’s peeping place|Kind of surgery
kick|Hit with the foot|Free one, for a footballer
kid|Young goat|Pull someone’s leg
kilometre|Just over three-fifths of a mile|One of 42 in a marathon, roughly
kin|Family|Next of these are told first
kingdom|United place in Europe|What Richard III would give for a horse
kit|Footballer’s clothes|Young fox
kitchen|Room for cooking|Place to leave if you can’t stand the heat
kite|It flies on a string|Red bird of prey seen over Wales
kitten|Baby cat|One of three who lost their mittens
kiwi|Fuzzy green fruit|Bird, fruit or New Zealander
knee|Joint in the leg|Proposer goes down on one
knew|Had in the mind|Was sure about
knife|Fork’s partner|Mack’s weapon, in song
knight|Man in armour|Horse on a chessboard
knit|Make a jumper|What brows and grannies do
knock|Tap on the door|Start of a joke, said twice
knot|Reef or granny|Sailor’s speed
know|Have in your head|Be sure
knowledge|All the things you’ve learned|London cabbie’s hard-earned learning
known|Famous|Not a mystery
koala|Australian tree hugger|Eucalyptus eater
lab|Where scientists work|Kind of dog in a white coat?
label|Clothing tag|Record company
labours|Hercules had twelve|Works hard
lack|Not have enough|Be without
ladder|Window cleaner’s need|Snake’s helpful partner
lady|Tramp’s partner in a film|Gentleman’s counterpart
ladybird|Spotted red beetle|Its house is on fire, in rhyme
lake|Windermere, for one|Swan’s place in ballet
lamb|Young sheep|Mary had a little one
land|What a pilot must do|Sailor’s welcome sight
landscape|Constable’s kind of painting|The page the wide way round
language|French or Spanish|It’s body, for some
lantern|Halloween pumpkin light|Light for Jack
lap|Once round the track|It vanishes when you stand up
large|Big|The biggest size of burger meal
laser|Beam of light in a CD player|Goldfinger’s threat to Bond
last|Final|What nice guys finish
late|Not on time|Like the White Rabbit
later|After now|“See you ..., alligator”
laugh|React to a joke|What hyenas seem to do
laughter|Sound of a happy audience|The best medicine, they say
launch|Rocket’s take-off|Send a ship on its way
laundry|Washing pile|Dirty stuff not to air in public
lava|It flows from a volcano|Vesuvius’s red-hot export
law|Rules of a country|Police work for it
lawsuit|Court case|Barrister’s outfit?
lay|Put on the table|Produce an egg
layer|Part of a cake|A hen, or a coat of paint
leader|Person in front|Follow this in a children’s game
league|Football competition|Twenty thousand of these under the sea, singly
leak|Drip from a pipe|Plumber’s problem
leap|Jump|Kind of year with an extra day
learn|Find out in school|What old dogs can’t do with new tricks
least|The smallest amount|“Last but not ...”
leather|Shoe material|It’s worn with a biker’s chain
leave|Go away|Holiday from work
lecture|University talk|Telling-off by a professor?
ledge|Narrow shelf|Place for a pie to cool
left|Not right|Port, to a sailor
leg|Limb with a knee|Table support
legend|Robin Hood’s story|Map’s key
legends|Stories of King Arthur|All-time greats
lemon|Yellow fruit|Sherbet’s flavour, or a useless person
lemonade|Fizzy drink|What to make when life gives you sour fruit
lend|Let someone borrow|What libraries do
lens|Camera part|It’s worn in the eye
leopard|Big spotted cat|One who can’t change its spots
less|Not as much|It’s more, to some designers
lesson|Teacher’s period|Schoolroom hour
let|Allow|Rented out
letter|Postman’s delivery|A or B, but not one
letters|The alphabet has twenty-six|Countdown round
lettuce|Salad leaves|Peter Rabbit’s snack that sounds like permission
level|Flat|Stage in a video game
lever|Machine’s handle|Crowbar, for example
liar|Person who doesn’t tell the truth|His pants are on fire
library|Place to borrow books|Shhh! Colonel Mustard’s place in Cluedo
lid|Top of a jar|Something to keep on a secret
lie|Something untrue|Stay flat
life|A cat’s is one of nine|It begins at forty
lift|Way up without stairs|Ride in someone’s car
light|Not heavy|It’s turned on at dusk
lighthouse|Ship’s warning tower|Virginia Woolf’s destination
lightning|It comes with thunder|It never strikes twice, they say
lights|Christmas tree decorations|Camera and action’s predecessor
lily|Flower on a pond|It isn’t improved by being gilded
limerick|Funny five-line poem|Irish city where verse is worse
limestone|Rock in many caves|Cheddar Gorge material
limit|As far as you can go|Speed sign’s number
linen|Sheets and tablecloths|Fabric made from flax
lip|Edge of your mouth|Cheek
liquid|Water, for example|Neither solid nor gas
list|Santa checks his twice|Lean to one side with the shopping?
listen|Use your ears|Silent, when rearranged
lit|Set on fire|Like candles on a birthday cake
little|Small|Like John, in Sherwood Forest
liver|Onion’s partner in a dish|Organ, or Merseyside bird
liverpool|The Beatles’ city|Anfield’s home
lizard|Gecko, for one|Cornwall’s southern reptile
load|Fill a washing machine|Weight off your mind
loan|Money from a bank|It’s of interest to the borrower
lobby|Hotel entrance|Try to persuade an MP
lobster|Red seafood with claws|Dali’s telephone topper
local|Nearby|Neighbourhood pub
locksmith|Key cutter|One to call when you’re shut out
lodge|Beaver’s home|Hunter’s cabin
log|Piece of firewood|Captain’s diary
logic|Mr Spock’s strong point|Sudoku solver’s need
lonely|Without friends|Like Sergeant Pepper’s hearts club
long|Not short|Yearn
look|Use your eyes|Before you leap, do this
loom|Weaver’s machine|Appear threateningly
loop|Roller coaster feature|Turn in a shoelace
loose|Not tight|Like a cannon, or a wobbly tooth
lord|Peer|Member of the upper house
lorry|Large road vehicle|Juggernaut
loss|Defeat|Not a profit
lost|Unable to find the way|Kind of property on the Tube
lot|Item at an auction|Large amount
lottery|Game with numbered balls|Saturday night’s draw
loudspeaker|Station announcement source|One blaring at a rock concert
low|Not high|Cattle’s comment
lower|Bring down|Opposite of upper
loyal|Always faithful|Like a card at the supermarket
loyalty|Dog’s great quality|Kind of card for points
luck|A four-leaf clover brings it|Beginner’s bonus
lucky|Like a horseshoe|Winning the raffle, say
lullaby|Song to send a baby to sleep|Brahms’s cradle music
lump|Bump on the head|Sugar’s form
lunar|Of the moon|Kind of eclipse
lunch|Midday meal|There’s no such thing as a free one
lure|Tempt|Angler’s bait
lute|Old stringed instrument|Tudor minstrel’s choice
lying|Not telling the truth|Horizontal, and untruthful
machine|Washing need|Ghost’s place
mad|Crazy|Like the Hatter
made|Created|Built
magazine|Vogue, for example|Reading matter, or bullets’ place
magic|Harry Potter’s subject|Paul Daniels’s trade
magnet|It attracts iron|It has two poles and sticks to the fridge
major|Officer above a captain|Tom, to ground control
make|Create|Brand of car
mammal|Whale or bat|Warm-blooded animal
mammoth|Woolly Ice Age elephant|Huge, like Manny
man|Adult male|Chess piece
manage|Run a football team|Cope
manager|Football team’s boss|Pep Guardiola, for one
manger|Bed for baby Jesus|Dog’s selfish place
mansion|Very big house|Millionaire’s home
many|A lot|“Too ... cooks spoil the broth”
map|It shows you the way|Treasure hunter’s guide
maple|Tree with a Canadian leaf|Syrup source for pancakes
marathon|Race of just over 26 miles|Pheidippides’s run, or a Snickers once
marmalade|Orange toast topping|Paddington’s favourite sandwich filling
marmite|Love it or hate it spread|Yeasty stuff on toast
marry|Tie the knot|What the vicar can do to a couple
mars|The Red Planet|Roman god of war
marsh|Boggy land|Mallow’s front
marshmallow|Campfire toasting sweet|Pink or white treat on hot chocolate
mash|Sausages’ potato partner|Crush with a fork
mask|It hides your face|Zorro wouldn’t be seen without it
masterpiece|Great work of art|The Night Watch, for one
mat|Something to wipe your feet on|Yoga student’s need
match|It lights a candle|Ninety minutes of football
mate|Friend|Check follower
maths|Subject with sums|Pythagoras’s subject
maximum|The most possible|147 at the snooker table
may|Month after April|Is allowed to
maybe|Perhaps|Neither yes nor no
mayor|Town leader with a chain|Dick Whittington, eventually
maze|Puzzle with paths|Hampton Court’s hedge attraction
meaning|What a dictionary gives|42 is that of life
meat|Lamb or beef|Butcher’s wares
medal|Olympic prize|It’s pinned on a hero
medicine|Spoonful from the doctor|Sugar helps it go down
medium|Between small and large|One claiming to speak to the dead
meet|Get together|What parallel lines never do
meeting|Office get-together|Brief encounter
melon|Large juicy fruit|Water carrier in the fruit bowl?
memo|Office note|Message for the staff
memory|Something you remember|Best-known song from Cats
men|Kings and bishops, in chess|Working ones have a club
mend|Fix|Stitch up
menu|List in a restaurant|What the waiter brings first
mercy|Kindness shown to an enemy|Its quality is not strained
mermaid|Woman with a fish’s tail|Copenhagen’s little statue
merry|Cheerful at Christmas|Like Robin Hood’s men
message|Text, for example|It’s found in a bottle
metal|Iron or tin|Heavy music
meter|Taxi’s fare counter|Gas man’s reading
metre|A hundred centimetres|Poet’s rhythm
microwave|Oven that pings|Quick way to a ready meal
midst|Middle|Centre, as in “in our ...”
might|Strength|Power
milk|It comes from cows|There’s no use crying over it
million|A one and six zeros|Chris Tarrant’s top prize
mine|Belonging to me|Where coal is dug
mineral|Kind of water|Neither animal nor vegetable
minor|Under eighteen|Not major
minus|Take away|Subtraction sign
minute|Sixty seconds|Extremely small
miracle|Water into wine, for one|Event on 34th Street
missing|Not there|Like a jigsaw’s last piece, too often
mist|Thin fog|Hill’s morning veil
mistake|Something wrong|What erasers are for
mix|Stir together|What a DJ makes
mixed|Like a grill or a salad|Kind of doubles at Wimbledon
moan|Complain|Sound from a ghost
mob|Unruly crowd|Group of kangaroos
mode|Way of doing something|Fashion
model|Catwalk walker|Airfix kit’s result
moist|Slightly damp|Like good cake
money|Pounds and pence|The root of all evil, some say
monk|Man in a monastery|Brother in brown
monster|Loch Ness has one|Frankenstein’s creation
moonlight|Nighttime glow|Beethoven’s sonata, or do a second job
moor|Open land with heather|Tie up a boat
moose|Large Canadian deer|Antlered beast that Fawlty hung up
mop|Floor cleaner|Untidy head of hair
moral|Fable’s lesson|High ground’s description
morning|Time before noon|Glory time, for Oasis
moss|Soft green plant|A rolling stone gathers none
most|Nearly all|The greatest amount
moth|Insect drawn to a light|It leaves holes in jumpers
mother|Lady with children|Goose, for nursery rhymes
motion|Movement|Proposal for debate
motor|Engine|Boat or bike’s need
motorcycle|Two-wheeler with an engine|Hell’s Angel’s ride
motto|Be Prepared, for the Scouts|Cracker slip’s words
mousetrap|Cheesy pest catcher|Long-running Christie play
mud|Wet earth|Hippo’s bath
muffin|Top-heavy cake|The Drury Lane man’s bread
mug|Coffee cup|Face that’s easily fooled
murder|Agatha Christie subject|Group of crows
museum|Place with dinosaur bones|Night-time place for Ben Stiller
music|What an orchestra makes|The food of love, perhaps
musician|Violinist, for example|Beethoven, for one
mustard|Hot, yellow ham sauce|Cluedo’s colonel
mute|Silent button on the remote|It makes a trumpet quieter
mystery|Agatha Christie story|Something for Scooby-Doo to solve
mystic|Fortune teller|Kind of pizza, for Julia Roberts
myth|Greek story with gods|Story of Icarus, for one
nail|It’s hit with a hammer|Something to file or varnish
naked|Wearing nothing|Like the emperor in his new clothes
name|What you’re called|John or Jane
nap|Short sleep|Forty winks
narrow|Not wide|Like the boats on a canal
nasty|Horrible|Not nice at all
nation|Country|One of six in a rugby contest
nature|Trees, birds and flowers|Nurture’s rival
naughty|Like a child on the step|On Santa’s other list
naval|Of ships and sailors|Kind of battle at Trafalgar
navy|Dark blue|Nelson’s force
near|Close|Not far
neat|Tidy|Without ice or water
neck|Giraffe’s long feature|Bottle’s narrow part
need|Must have|A friend in this is a friend indeed
needle|Haystack’s lost item|Record player’s part
nephew|Your brother’s son|Huey, to Donald Duck
nerve|Dentist’s sensitive target|Courage or cheek
nervous|Like someone before an exam|Kind of system in the body
nest|Bird’s home|Empty when the children leave
net|It separates tennis players|After tax
nettle|Stinging plant|It should be grasped, they say
network|Computers joined together|Tube map’s subject
never|Not at any time|Peter Pan’s land
new|Just bought|Kind of moon you can’t see
newly|Not long ago|How honeymooners are wed
news|Ten o’clock programme|“No ... is good ...”
newspaper|The Times, for one|Fish and chips wrapping, once
next|The one after this|Shopkeeper’s call to the queue
nib|Tip of a pen|Writer’s point
nice|Pleasant|Kind of biscuit from the Riviera?
night|When the stars come out|Twelfth, for Shakespeare
nightclub|After-hours dancing place|Place with a bouncer
nightingale|Bird that sang in Berkeley Square|Florence, the lady with the lamp
nightmare|Bad dream|One on Elm Street
nil|Football score of none|Nothing in the net
nine|Three threes|Number for a cat’s lives
ninja|Black-clad Japanese fighter|Turtle’s martial role
noble|Like a lord|Like helium and neon gas
nobody|Not a single person|This person’s perfect, they say
nod|Say yes without speaking|Head movement in bed
node|Point where lines meet|Lump on a stem
noise|Loud sound|Neighbour’s complaint
noon|Midday|High time for a gunfight
nor|Neither’s partner|“Neither here ... there”
norm|What’s usual|Standard behaviour
normal|Usual|Like service being resumed
north|Compass point|Gaskell’s partner for South
not|Word that makes a negative|“Waste ..., want ...”
note|Short letter|Do or re or mi
notebook|Reporter’s need|Tear-jerking film, with “The”
nothing|Zero|Much ado’s subject
notice|Pay attention to|Something handed in by one leaving work
now|At this moment|There’s no time like it
nowhere|Not in any place|The Beatles’ man’s place
nuisance|Annoying person|Pest
nun|Woman in a convent|Creature of habit
nurse|Hospital worker|Florence Nightingale’s job
nursery|Place for toddlers|Kind of rhyme or slope
nut|Almond or cashew|Bolt’s partner
nylon|Tights material|Parachute fabric
oak|Tree that grows from an acorn|It was once a little nut
oar|Rower’s need|Blade in the water
oasis|Desert watering place|Gallagher brothers’ band
oat|Porridge grain|Milk alternative source
oath|Promise in court|Hippocrates’ is for doctors
obey|Do as you’re told|Follow orders
object|Thing|Barrister’s action in court
oboe|Woodwind instrument|Orchestra tunes to it
obstacle|Something in the way|Egg and spoon alternative, as a race
obvious|Easy to see|As plain as the nose on your face
ocean|Atlantic, for example|It’s crossed by a liner
october|Halloween month|It was once the eighth month
octopus|Sea creature with eight arms|Its garden is Ringo’s dream
odd|Like the numbers one, three and five|Strange
odds|Bookmaker’s numbers|They’re against you at ten to one
off|Not on|Smelling, like old milk
offer|Half price, perhaps|Something you can’t refuse
office|Place of work|David Brent’s workplace
officer|Policeman’s title|Gentleman’s partner, with Richard Gere
often|Many times|Again and again
oil|Salad dressing ingredient|Painting that’s well greased?
okay|All right|Thumbs up
old|Not young|Getting on
olive|Popeye’s girlfriend|Martini item
omelette|Dish of beaten eggs|You can’t make one without breaking eggs
omen|Sign of what’s to come|A single magpie, to some
once|One time|First word of many a fairy tale
one|Single|Number of partridges in a pear tree
onion|It makes you cry in the kitchen|It has layers, like an ogre
only|Just|Kind of child without siblings
open|Not closed|Golf tournament that isn’t shut
opener|Tin’s need|First batsman
opening|Gap|First night
opera|Musical play that’s all sung|Carmen, or The Magic Flute
operator|Machine worker|Sade’s was smooth
opinion|What you think|One’s matter of taste
opposite|Black, to white|Hot, to cold
opt|Choose|Make up your mind
optician|Glasses seller|Eye tester
oral|Kind of French exam|Spoken
orange|Fruit full of vitamin C|It has no perfect rhyme, they say
orangutan|Ginger ape|King Louie, in The Jungle Book film
orb|Royal globe|It’s held in the hand at a coronation
orbit|Path round a planet|What satellites do
orchard|Apple trees’ place|Chekhov’s was full of cherry trees
orchestra|Players with a conductor|It has a pit but no coal
orchid|Exotic flower|Bloom prized on many a windowsill
order|Tell someone to do something|Law’s partner
ordinary|Nothing special|Like seats that aren’t VIP
ore|Rock containing metal|Miner’s find
organ|Church instrument|Heart or liver
original|First, not a copy|Kind of sin
orphans|Oliver Twist and Annie|Children like those in a Victorian home
ostrich|Largest bird|Bird said to bury its head in the sand
other|Not this one|Significant one is a partner
otherwise|If not|Or else
otter|Sleek river animal|Tarka, for one
ought|Should|Is supposed (to)
our|Belonging to us|Not their
out|Not at home|Umpire’s decision
outer|Kind of space|Further from the centre
outside|In the open air|Not in
oval|Egg shape|Cricket ground in south London
oven|Bread bakes in it|Bun’s place, for an expectant mum
over|Finished|Six balls
overtake|Pass another car|Go by in the fast lane
owe|Need to pay back|Be in the red
owl|Bird that hoots|One’s a wise night flier
own|Have|Admit, with “up”
owner|Person something belongs to|The dog at the other end of the lead?
oxygen|Gas we breathe|It’s a third of water’s formula
oyster|Pearl’s home|London traveller’s card
pace|Speed|One step
pack|Fill a suitcase|Group of wolves
package|Kind of holiday|Parcel
pad|Paper for notes|Lily’s landing place
page|Part of a book|Boy at a wedding
pain|What a dentist tries not to cause|French bread that hurts?
painful|Hurting a lot|Like stepping on Lego
painter|Van Gogh, for one|Decorator
painting|The Mona Lisa, for one|Dorian Gray’s problem
pair|Two socks, for example|Two aces
pan|It’s used on a hob|Wendy’s flying friend
pancake|It’s tossed on Shrove Tuesday|It’s flat as a proverb
panda|Black and white bear|Bamboo eater from China
panel|Judges on a talent show|Solar roof item
panic|Sudden great fear|Corporal Jones’s advice: don’t do it
panther|Black big cat|Clouseau’s was pink
paper|Origami need|It beats rock
parade|Street procession|It’s rained on by spoilsports
paradox|This sentence is false, for one|Two doctors, by the sound of it, in a puzzle
parcel|Something to pass at a party|Christmas courier’s delivery
parking|What a meter is for|Warden’s concern
parrot|Pirate’s shoulder bird|It’s dead, in a Python sketch
parsley|Green herb|First of four herbs at Scarborough Fair
parsnip|Creamy-white root|Christmas dinner root, often honeyed
partner|Husband or wife|Dancer’s other half
pass|Succeed in an exam|Mountain route, or a free ticket
passage|Secret way through a castle|Piece of text
passenger|Person on a bus|One along for the ride
passion|Kind of fruit|Strong feeling
past|History|It’s a foreign country, wrote Hartley
pasta|Spaghetti or macaroni|Penne for your thoughts
paste|Copy’s follower on a computer|Wallpaper need
pastry|Pie crust|It might be puff or filo
pasty|Cornish miner’s meal|Looking pale, like a Cornish snack
pat|Touch gently|Portion of butter
patch|Eye cover for a pirate|Where pumpkins grow
path|Garden walkway|Follow it through the woods
patience|Card game for one|Saint’s virtue
patient|Hospital visitor|Good at waiting, as in a doctor’s waiting room
patrol|Guard’s walk|Go on the beat
pattern|Stripes or spots|Knitter’s guide
paw|Animal’s foot|It may be offered to shake
pay|Hand over money|What comes in on payday
payment|It’s made at the till|Cash, card or contactless
pea|Small green vegetable|Princess’s mattress problem
peace|It comes after war|Tolstoy’s second subject
peacock|Bird with a showy tail|Cluedo’s Mrs
peanuts|Elephants’ snack|Snoopy’s comic strip
pear|Green fruit|Partridge’s place, with tree
pearl|Oyster’s treasure|Earring for Vermeer’s girl
peat|Garden compost material|Bog fuel
pebble|Small round beach stone|Brighton beach unit
peel|Take the skin off|What to do to a banana, or if sunburnt
peer|Lord|Look closely, m’lord
peg|It holds washing on the line|Tent securer
pelican|Bird with a big beak pouch|Kind of crossing
pen|Writing tool|Where sheep are kept
penalty|Spot kick|England’s shoot-out worry
pencil|Drawing tool with lead|A rubber is its neighbour
penguin|Bird in a dinner jacket|Batman’s enemy, or a chocolate bar
pension|Retired person’s income|What a senior draws
pepper|Salt’s partner|Peter Piper’s pickled pick
peppermint|Toothpaste flavour|Tea flavour, or creams
perfect|Without a single mistake|What practice makes
perform|Act on stage|Do as a circus seal does
perhaps|Maybe|Possibly
perk|Company car, for instance|Benefit of the job
person|Human|Any man or woman
pet|Goldfish or hamster, perhaps|Stroke
petal|Part of a flower|He loves me, he loves me not counter
petrol|Fuel for cars|What the pump supplies
pheasant|Game bird with a long tail|One plucked in a tongue-twister
photo|Holiday snap|Kind of finish at the races
photograph|Picture taken with a camera|Ed Sheeran’s love-keeping song
photography|Camera club’s interest|Ansel Adams’s art
phrase|A few words together|Once in a blue moon, for instance
piano|Instrument with 88 keys|Chopin’s instrument
pick|Choose|Guitarist’s tool
picnic|Outdoor meal|Teddy bears’ woodland event
pie|Pastry dish|A magpie finished?
piece|Bit of a jigsaw|Knight or bishop
pier|Seaside walkway|Brighton’s extends into the sea
pig|Farm animal that oinks|Greedy one from the sty
piglet|Pooh’s small friend|Little squealer
pigment|Paint’s colouring|What gives ink its colour
pilgrim|Mayflower passenger|Traveller to Canterbury or Mecca
pilot|Aeroplane’s captain|First episode of a TV series
pin|Sharp fastener|What wrestlers do to win
pinch|Squeeze between two fingers|Small amount of salt
pineapple|Spiky tropical fruit|Controversial pizza topping
pint|Milk bottle’s amount|Pub order
pip|Apple seed|Dickens’s boy with great expectations
pipe|Plumber’s item|Magritte said his picture wasn’t one
pirate|Long John Silver, for one|One saying “Arrr!” near Penzance
pirates|Jolly Roger crew|Gilbert and Sullivan’s Penzance men
pistol|Small gun|Starter’s need
pit|Coal mine|Where racing drivers stop
pitch|Football field|How high a note is
pity|Feel sorry for|“More’s the ...!”
pixie|Little fairy person|Cropped hairstyle
pizza|Round Italian meal|Tower of Pisa? No, dish from Naples
place|Where something is|First, second or third
plain|Without a pattern|Salisbury’s is home to Stonehenge
plan|Architect’s drawing|What a schemer hatches
plane|It takes off from a runway|London tree with wings?
planet|Saturn, for one|Pluto, once
planets|Earth and Mars|Holst’s suite
plaster|It covers a cut|Finish a wall
plastic|Lego material|Kind of surgery
platform|Where train passengers wait|Nine and three-quarters, at King’s Cross
play|Hamlet or Macbeth|What to do when the cat’s away
player|Member of a team|One strutting and fretting on stage
playful|Like a kitten|Full of fun
plaza|Spanish town square|Grand New York hotel
plead|Beg|Say guilty or not
pleasant|Nice|Like a Sunday stroll
plenty|More than enough|Lots of fish in the sea, say
plot|Story line|Guy Fawkes’s gunpowder scheme
plug|It keeps water in the bath|Electric need for a sink?
plum|Purple fruit|Jack Horner’s find
pocket|Trouser feature|Snooker target
pod|Case for peas|Group of whales
poem|It often rhymes|Daffodils, by Wordsworth
poetry|Verse|Motion’s art
poison|Arsenic, for example|Bad stuff in a queen’s apple
polar|Kind of white bear|Like Scott’s expedition
policeman|Sting, for example|Plod, for one
polite|Well-mannered|Always saying please and thank you
polo|Game on horseback|Mint with a hole for a horse rider?
pond|Garden goldfish home|Atlantic, jokingly
pool|Place for swimming|Game with pockets
pop|Fizzy drink|Go the weasel’s way
popcorn|Cinema snack|It’s heated till it jumps
poppy|Remembrance Day flower|Flower that made Dorothy sleep
popular|Having lots of friends|Glinda’s song in Wicked
population|Number of people in a place|What a census counts
porch|Shelter by a front door|Wellies’ place outside a house
pork|Meat for a crackling roast|It’s in a Melton Mowbray pie
porridge|Goldilocks’s stolen breakfast|Fletcher’s time inside
portion|One helping|Serving of chips
postage|Stamp’s purpose|Packing’s partner
postbox|Letters go in here|Red street feature
postcode|Part of your address|SW1A 1AA, for Buckingham Palace
postman|Letter carrier|Pat, or one who always rings twice
pot|It holds a plant|What a snooker player tries to do
potato|Chips are made from it|One, two, three, four in a counting rhyme
pottery|Clay cups and plates|What Demi Moore made in Ghost
pouring|Raining hard|What the waiter’s doing with the wine
poverty|Being very poor|Something for Bob Geldof to make history
powder|Talcum, for one|Fresh snow for skiers
power|Electricity|Superman has more than one
practice|It makes perfect|Doctor’s place of work
pray|Speak to God|What mantises seem to do
prefer|Like better|Would rather have
prepare|Get ready|Lay the table, say
present|It’s under the Christmas tree|Here and now
president|Lincoln or Obama|One in the White House
press|Push, like a button|Newspapers
pretend|Make believe|Play at being
pretty|Attractive|Quite, like Julia Roberts’s woman
prey|Hunted animal|A mouse, to an owl
pride|Group of lions|Prejudice’s partner
priest|Church leader|Father, but not a dad
prince|Harry, for one|One turned back from a frog
princess|Leia or Diana|One disturbed by a pea
print|Use this to get a page from a computer|Detective’s finger find
printer|It puts computer pages on paper|Caxton, for one
prison|Place with cells|Monopoly’s jail, by another name
privacy|Hermit’s need|What net curtains give
private|Not for everyone|Lowest soldier, or Ryan’s rank
problem|Something to solve|Houston’s news from Apollo 13
produce|Make|Fruit and vegetables at the market
professor|University teacher|Plum, for one
profit|Money made by a business|It sounds like Elijah’s gain
program|Set of computer instructions|What a coder writes
progress|Moving forward|Bunyan’s pilgrim made it
project|School topic work|Show on a screen
promise|I’ll never tell, for one|Give your word
proof|Pudding’s is in the eating|Evidence
prop|Item on a stage|Rugby forward
protect|Keep safe|Serve’s partner, for police
protest|March with banners|Demonstrate
proud|Like a peacock|Very pleased with yourself
pub|Where to buy a pint|Local
public|Open to everyone|School that’s really private
pudding|Yorkshire, for one|Black breakfast item
puddle|Peppa Pig’s muddy place|Doctor Foster’s downfall
puff|Magic dragon of song|Cream-filled pastry
pug|Small dog with a flat face|Wrinkly companion
pulse|Nurse’s wrist check|Lentil or chickpea
pumpkin|Halloween lantern|Cinderella’s coach, after midnight
punch|Judy’s husband|Party drink with a kick
pup|Young seal|Baby barker
pupil|School student|Centre of the eye
puppy|Young dog|Love that doesn’t last
pure|Unmixed|Like driven snow
purse|Money holder|You can’t make a silk one from a sow’s ear
push|Shove|Midwife’s instruction
put|Placed|Laid down
pyramid|Egyptian tomb|Toblerone segment’s shape, nearly
python|Large snake|Monty’s flying circus surname
quality|How good something is|Kind of street for sweets
quarter|25 per cent|Mercy, when none is given
quay|Boat landing place|Dock that sounds like it opens a lock
quiet|Like a mouse|In need of the volume turned up
quota|Fisherman’s limit|Fixed share
rabbit|Hutch pet|Talk a lot, in Cockney
raccoon|Masked American animal|Dustbin raider in the States
race|The Grand National, for instance|The tortoise won it
racket|Tennis player’s need|Loud noise
radar|Air traffic controller’s screen|It finds planes from either direction
radio|The Archers is on it|Marconi’s sound invention
radish|Small, peppery red root|Hot little salad item
raft|Simple flat boat|Castaway’s construction
rage|Great anger|It’s a problem on the roads
rail|Train’s track|Towel’s place
rainbow|Seven-coloured arc|Bluebirds fly over it, in Dorothy’s song
rainforest|Amazon jungle|Hot, wet home for toucans
rainy|Kind of day to save for|Like Manchester, supposedly
raise|Lift up|Poker player’s move
ram|Male sheep|One butting in
ramp|Slope for wheelchairs|Skateboarder’s launch pad
ran|Went fast|Was in charge of
ranch|Cowboy’s workplace|Texan’s spread, or salad dressing
rang|Called on the phone|Went off, like an alarm
range|Mountains in a row|Cowboy’s home is on it
rap|Spoken music|Knock on the door
rapid|Very fast|Fast-flowing part of a river
rare|Not often seen|How some like steak
rash|Itchy red patch|Too hasty
raspberry|Soft red fruit|Rude noise, or a ripple flavour
rat|Large rodent|Leave a sinking ship like this
rate|Speed|Think highly of
ratio|Two to one, for instance|Golden thing in design
rattlesnake|Noisy-tailed reptile|One giving a warning shake
raven|Tower of London bird|Poe’s poetic bird
raw|Not cooked|Like sushi fish
ray|Beam of sunlight|Flat fish
reach|Get to|Stretch out for
react|Respond|Do something in return
read|Enjoy a book|What you’re doing now
reader|Person with a book|Librarian’s customer
ready|All set|Steady’s forerunner
real|Not fake|Madrid’s royal football team
reality|Kind of TV like Big Brother|Dream’s opposite
really|Very|Is that so?
rear|Back|Bring up a child
reason|It explains why|Rhyme’s partner
rebel|One who won’t obey|James Dean’s role without a cause
recap|Go over the main points|Previously on... summary
receipt|Shopper’s proof|Refund seeker’s need
recipe|Cook’s instructions|A list of ingredients comes first in it
recipes|Cookery book contents|Mrs Beeton’s collection
record|LP or world best|Something for athletes to break
recover|Get better|Upholster a chair again
recycle|Use the green bin|Pedal once more, for the planet?
recycling|Putting bottles in the right bin|Giving rubbish a second life
red|Colour of a post box|Stop signal
reduce|Make smaller|Reuse and recycle’s partner
reed|River bank plant|Clarinet’s vital part
reef|Coral structure|Knot on the Great Barrier?
reel|Fishing line holder|Scottish dance
refer|Send to a specialist|It reads the same backwards
referee|Man with a whistle|One showing yellow cards
refugee|Person fleeing a war|Paddington, in a way
reign|Queen Victoria’s was long|Sounds like wet weather for a king
reindeer|Santa’s sleigh puller|Dancer or Prancer
relative|Aunt or cousin|One at a family gathering
relax|Take it easy|Put your feet up
relaxed|At ease|Like one in a hammock
relay|Race with a baton|Race for a team of four
rely|Depend|Count (on)
remain|Stay|2016 vote loser
remember|Not forget|The fifth of November is a day to do this
remote|TV control|It hides down the back of the sofa
replace|Put a new one in|Put back
reply|Answer|RSVP request
reptiles|Snakes and lizards|Cold-blooded creatures
request|Ask for|Song asked for on the radio
rescue|Lifeboat crew’s job|Come to the aid of
resident|One who lives in a place|One with a parking permit
respect|Aretha’s demand|High regard, spelled out by Aretha
rest|Take a break|Snooker player’s long support
restaurant|Place to eat out|Michelin star’s place
result|Football score|What an exam taker waits for
return|Come back|Kind of train ticket
reveal|Show|Magician’s final moment
revolution|French event of 1789|One turn of a wheel
reward|Wanted poster offer|Virtue is its own
rhino|Animal with a horn on its nose|Thick-skinned animal, or cash
rhubarb|Pink stalks in a crumble|Crowd’s stage mutter
rhyme|Moon and June do it|What poems and nurseries have
rhythm|Drummer’s beat|Beat without a vowel
rib|Bone in your chest|Adam’s spare part
ribbon|Present decoration|Gymnast’s twirler
rich|Having lots of money|Like a fruit cake or a sheikh
rid|Free, as in “get ... of”|Good start to a riddance?
riddle|Sphinx’s question|What’s black and white and read all over, for one
ride|Go on a horse|Fairground attraction
rider|Person on a horse|Jockey
ridge|Long, narrow hilltop|Roof’s highest line
rig|Oil platform|Fix a result unfairly
right|Correct|Two wrongs don’t make one
rigid|Not bending|Stiff
rim|Edge of a glass|Salty part of a margarita
ringmaster|Circus boss|Man in a top hat under the big top
riot|Violent street trouble|Police disperse it
rip|Tear|What you hear bending over
ripe|Ready to eat, like fruit|What bananas do, then turn brown
ripple|Pebble’s effect on a pond|Raspberry ice cream feature
rival|Competitor|City, to United
river|Thames or Trent|One’s behind the bridge on the way to Kwai
roast|Sunday lunch|Cook potatoes in the oven
rob|Steal from|Hold up a bank
robbery|Bank raid|Great train crime
robe|Dressing gown|Judge’s garment
robin|Christmas card bird|Batman’s partner
robot|Machine that may look like a person|Vacuuming gadget, these days
rock|Stick from Blackpool|Elvis’s kind of music
rocket|Moon mission need|Peppery salad leaf
rocky|Boxer in a film with steps|Like a bumpy road
rod|Fishing need|Pole for catching perch?
role|Actor’s part|Hamlet, for example
roll|Hot dog’s bread|Rock’s partner
roman|Like Caesar|Kind of numeral or candle
romance|Mills and Boon story|Love affair
rooster|Farmyard alarm clock|Male chicken
rope|Tug of war need|Weapon in the library, perhaps
rosy|Pink, like cheeks|Like an optimist’s outlook
rough|Not smooth|Where a bad golf shot lands
round|Shaped like a ball|Drinks for everyone
roundabout|Playground ride that spins|Where to give way to the right
route|Way on a map|Sixty-six, for American drivers
row|Use oars|Loud argument
royal|Of a king or queen|Kind of flush that can’t be beaten
royalty|Kings and queens|Author’s share
rub|What polishers do|How to get a genie out
ruby|Red gem|Kind of slippers or wedding
rude|Bad-mannered|Like someone who sticks their tongue out
rug|Small carpet|Snug bug’s place
rugby|Game with an oval ball|Warwickshire school and its sport
rule|It’s made to be broken|Britannia’s action
ruler|King, or a pupil’s straight edge|One with twelve inches
rum|Pirate’s drink|Odd spirit
rumba|Cuban ballroom dance|Latin dance
run|Go fast|Score one at cricket
rung|Step on a ladder|The bottom one’s for beginners
runner|Marathon athlete|Kind of bean
running|Jogger’s sport|Kind of nose or commentary
rush|Hurry|What fools do in, where angels don’t
rust|Reddish coating on old iron|Old banger’s problem
rusty|Like an old gate|Out of practice
rut|Groove made by a wheel|Where you’re stuck in boring ways
sack|Santa’s bag|Fire, or what potatoes come in
sad|Unhappy|In a blue mood
saddle|Seat on a horse|Bike part to be sore from
sadness|Blue one in Inside Out|Unhappy feeling
safari|Holiday to see lions|Trip for the big five
safe|Where a bank keeps money|Better this than sorry
sail|Yacht’s sheet|It catches the wind at sea
sailing|Yachtsman’s sport|Rod Stewart’s hit about going home
sake|Purpose, as in “for goodness ...”|Japanese rice wine
salad|Lettuce and tomato dish|Caesar’s is served cold
sale|January shopping event|Going, going, gone event
same|Not different|Order for another round: “... again”
sand|Beach material|Castle builder’s need
sandwich|Bread with a filling|Kent town, or its earl’s snack
sandy|Like a beach|Olivia’s role in Grease
sardine|Tin fish|One of many squashed on the Tube
sat|Took a chair|What the cat did on the mat
satchel|Old-fashioned schoolbag|What Shakespeare’s whining schoolboy carried
saturday|First day of the weekend|Its child works hard for a living
saturn|Planet with rings|It’s sixth from the sun
saucer|Cup’s partner|Flying one carries aliens
sauna|Very hot, steamy room|Finnish bathing place
sausage|It’s served with mash|Meat in a roll
saw|Tool with teeth|Witnessed
say|Speak|What Simon does
scale|Fish’s body covering|Climb a musical exercise
scan|Hospital image|What the supermarket checkout does
scandal|Newspaper’s shocking story|Something shocking for a tabloid
scar|Mark left by a cut|Simba’s wicked uncle
scare|Frighten|Crow’s front part
scarecrow|Straw man in a field|Worzel Gummidge, for one
scarf|Neck warmer|Dr Who’s long one
scene|Part of a play|Something embarrassing to make
school|Place to learn|Lots of fish
science|Lab subject|Physics, for one
scissors|Paper cutters|They beat paper but lose to rock
scoop|Ice cream serving|Reporter’s dream
scooter|Two-wheeler for a child|Mod’s transport
scout|Boy with a woggle|Finch’s daughter who mocks no birds
scrap|Small piece|Playground fight over old metal
scratch|Itch reliever|What cats do to the sofa
scream|Loud, frightened cry|Munch’s famous painting
screw|Carpenter’s twisty fastener|A loose one is a sign of madness
screwdriver|Handyman’s tool|Vodka and orange
scrub|Clean hard|What surgeons do first
sculpture|Rodin’s The Thinker, for example|Marble work
sea|The Baltic or the Black|Ship’s place
seagull|Seaside chip stealer|Chekhov’s bird
seahorse|Fish whose father carries the babies|Ocean animal that’s never ridden
seal|Sea animal that claps|Close an envelope
seam|Line of stitches|Layer of coal
search|Look for|What Google does
seaside|Bucket and spade place|What I do like to be beside
season|Spring or summer|Add salt and pepper
seat|Theatregoer’s place|It’s in the back of trousers
seaweed|Slimy beach plant|Sushi’s green wrapping
second|Silver medal place|It’s just a tick
secret|Something you mustn’t tell|What Victoria has, on the high street
section|Part|Orange segment
see|Notice with your eyes|Bishop’s area
seed|A plant grows from it|Top player at Wimbledon
seek|Look for|Hide’s follow-up
seem|Appear to be|Give the impression
seesaw|Playground ride for two|Margery Daw’s plaything
select|Choose|Pick
selfish|Not sharing|Like Wilde’s giant
sell|Exchange for money|What shops do
semi|House joined to one other|Match before the final
send|Post|Put in the mail
sentence|It ends with a full stop|Judge’s words
september|Back-to-school month|Earth, Wind and Fire’s night to remember
service|Tennis player’s first shot|Petrol stop on the motorway
set|Group of things that go together|Go down in the west
seventeen|Learner driver’s age|Dancing Queen’s age
seventy|Three score and ten|Motorway limit
sew|Use a needle and thread|What a tailor does
sewn|Joined with thread|Stitched
shade|Cool place out of the sun|Lamp’s top
shadow|Peter Pan’s lost item|It follows you on a sunny day
shakespeare|Hamlet’s creator|Stratford’s famous son
shallow|Not deep|Lady Gaga’s film duet
shape|Circle or square|Sort of thing pilates gets you in
share|Give some to others|Stock market unit
sharp|Like a razor|Half a note higher
she|That woman|Seller of sea shells
shed|Garden hut|Lose leaves or fur
sheep|Woolly animal|Count these to sleep
shelf|Books go on it|Elf’s Christmas perch
shell|Snail’s house|Beach collector’s find
shelter|Bus stop’s cover|Place for homeless dogs
sheriff|Nottingham’s villain|Man with a star
shield|Knight’s protection|Captain America’s round weapon
shine|Polish|What the sun and stars do
ship|Titanic, for example|It’s in a bottle, for a patient hobbyist
shipwreck|Mary Rose, for example|Crusoe’s bad day at sea
shirt|Garment with a collar|Gambler’s loss
shoe|Trainer or slipper|Old woman’s home, in rhyme
shoelace|Trainer’s tie|It needs a bow
shore|Edge of the sea|Where sea shells are sold
short|Not tall|Like Napoleon, supposedly
shorter|Not as tall|Like the days in autumn
shot|Photograph|Fired a gun
shovel|Tool for snow|Gravedigger’s need
show|Let people see|Theatre performance that must go on
shrimp|Small, pink seafood|Something to put on the barbie
shrug|I don’t know gesture|What shoulders can do
shutter|Window’s wooden cover|Camera part
shy|Easily embarrassed|Coconut stall
sick|Ill|How the parrot feels
side|Edge of a square|Team
sigh|Sound of relief|Breath from a lover
sight|One of five senses|What an optician tests
signal|Traffic lights give one|Mobile user’s need
signature|Your name in your own handwriting|Autograph hunter’s quarry
silence|Library rule|It’s golden
silver|Second place medal|The Lone Ranger’s horse
silverware|Cutlery|Trophies, to a football fan
similar|Almost the same|Much alike
sin|Something wicked|Envy or sloth
since|From that time|As
sing|Use your voice in a choir|What a kettle does before it boils
singer|Adele, for one|Sewing machine maker with a good voice?
sip|Drink a little|Take tea politely
sir|Knight’s title|Teacher’s title
siren|Ambulance’s sound|Singer who tempted sailors
sister|Female in the family|Kim to Kourtney, or a nun
sit|Take a chair|Order for Fido
site|Place for building or camping|Web address location
six|Half a dozen|Over the boundary
size|Shoe shop question|Small, medium or large
skate|Move over ice|Flat fish with wheels?
skateboard|Four-wheeled plank|Bart Simpson’s transport
skeleton|Bones in a biology lab|Cupboard’s secret
skeletons|Sets of bones|They’re found in cupboards
sketch|Quick drawing|Comedy show part
ski|Slide down a snowy mountain|Go downhill fast
skill|Something you’re good at|It comes with practice
skin|Peel|Outside of a sausage
skip|Miss out|Builder’s rubbish container
skull|Head bones|Pirate flag feature
sky|Where clouds are|The limit, they say
skyscraper|Very tall building|The Shard, for one
slam|Close a door loudly|Grand victory in tennis
sled|Vehicle for snow|Husky’s burden
sleep|What you do at night|To dream, perchance
sleeper|Night train|One who dreams
sleeping|Like Beauty in the fairy tale|What policemen on the road are doing
sleet|Snow and rain mixed|Winter weather that can’t decide
slid|Moved smoothly|Went down the banister
slim|Not fat|Like a small chance
slipper|Indoor shoe|Cinderella’s lost property
slot|Place for a coin|Fruit machine’s opening
sloth|Slow, hanging animal|Deadly sin that hangs upside down
slowly|Without hurrying|How the tortoise went, but surely
slug|Snail without a shell|Lettuce eater
small|Not big|Clothes size for the washing line?
smart|Clever|Like today’s phones
smell|What noses do|A skunk has a strong one
smoke|It comes from a chimney|There’s none without fire
smooth|Without bumps|Not crunchy, like peanut butter
snail|Slow creature with a shell|It’s on the menu in France
snake|Python or cobra|Ladder’s partner
snap|Card game|What crocodiles and twigs do
snow|It falls in winter|It’s white, like the dwarfs’ friend
snowball|Winter missile|Winter fight need, or yellow cocktail
snowboarder|Winter Olympian|One doing tricks on a half-pipe
snowfall|Winter forecast|It makes skiers happy
snowman|Winter garden figure|One walking in the air
snug|Warm and cosy|Small room in a pub
soak|Make very wet|Long bath
soap|Bathroom bar|EastEnders, for one
sob|Cry noisily|Kind of story to bring tears
sober|Not drunk|Like a judge, in the saying
sock|It goes inside a shoe|Tumble dryer’s victim
socket|Plug’s place|Eye’s hollow
sofa|Seat for two or more|Place to hide during Doctor Who
soft|Like a pillow|Not hard, like some drinks
soil|What plants grow in|Make dirty
solar|Of the sun|Kind of system or panel
soldier|Army member|Strip of toast for an egg
solid|Not liquid or gas|Like a rock
solo|On one’s own|Han in Star Wars
solve|Find the answer to|What you’re trying to do now
some|A few|Part of a troublesome lot
someone|A person|Adele’s was like you
something|Not nothing|George Harrison’s love song
son|Male child|Here comes the sun, we hear
song|Yellow Submarine, for one|Bird’s morning offering
sorry|Word of apology|It seems to be the hardest word, to Elton
sort|Put in order|Kind
soul|Inner spirit|Aretha Franklin’s music
sour|Like lemons|How milk goes
spa|Place for a pampering|Bath, for one
space|Astronaut’s place|The final frontier
spade|Digging tool|Black card for a gardener
spaghetti|Bolognese pasta|Kind of western
spanish|Language in Madrid|Kind of omelette
spark|Start of a fire|Plug’s output
sparkle|Shine like glitter|What diamonds do
sparrow|Small brown garden bird|Captain Jack’s surname
speaker|Hi-fi part|One keeping order in the Commons
spear|Thrown weapon|Asparagus unit
special|K cereal word|Restaurant’s dish of the day
speech|Best man’s task|The King’s was hard, in a film
speed|Miles per hour|Police camera’s concern
spell|Wizard’s magic words|Put letters in the right order
spend|Use money|What misers hate to do
sphere|Ball shape|Globe or marble
spider|Miss Muffet’s visitor|Eight-legged spinner
spin|Turn round and round|Shane Warne’s art
spinach|Popeye’s food|Green stuff that comes in a can for a sailor
spine|Your backbone|Book’s edge that faces out
spirit|Ghost|Whisky or vodka
spit|Barbecue rod|Llama’s bad habit
splash|Noise of a belly flop|Puddle jumper’s aim
spoil|Ruin|What too many cooks do
spoke|Bicycle wheel part|Talked
sponge|Cake for a Victoria sandwich|Bob who wears square pants
spoon|Stirrer|The dish ran away with it
sport|Tennis or hockey|Good loser
spot|Pimple|Leopard’s unchangeable feature
spray|Perfume bottle’s output|Banksy’s method with paint
spring|Season with lambs|Mattress part
spy|James Bond, for example|What I do with my little eye
square|Shape with four equal sides|Nine, to three
squash|Orange drink|Court game, or a pumpkin
squirrel|Nut-burying animal|Nutkin, for one
stab|Wound with a knife|Have a go: “take a ...”
stable|Nativity play setting|Not wobbly
stack|Neat pile|Pancakes’ arrangement
staff|People who work in a shop|Wizard’s stick
stag|Male deer|Party for the groom
stage|Theatre platform|All the world is one
stain|Red wine spill’s result|Mark on the carpet
stair|Step in a house|Christopher Robin sat halfway down one
stale|Like old bread|No longer fresh
stamp|It goes on a letter|Penny Black, for one
stand|Get on your feet|Put up with
stapler|Paper fastener on a desk|Office item that Tim set in jelly
star|It twinkles in the sky|Leading actor
stare|Look for a long time|It’s rude to do it
start|Begin|Race’s opening
starter|First course|Bamber Gascoigne’s ten-pointer
state|Texas or Utah|Say clearly
station|Euston or Waterloo|Where Paddington was found
statue|Nelson’s Column has one on top|Liberty, for one
stay|Don’t go|Command to a dog
steal|Take without paying|What a real bargain is
steam|Kettle’s output|Stephenson’s power
steep|Hard to climb|Like an overpriced hill
steer|Turn the wheel|Bullock behind the wheel?
stem|Flower’s stalk|Part of a wine glass
step|Part of a staircase|One small one for a man
stern|Very strict|Back of a boat
stew|Meat and vegetable dish|Worry over a casserole
stick|Dog’s toy to fetch|Sort of insect like a twig
sticky|Like jam or glue|Like a toffee pudding
sting|Bee’s weapon|It’s in the tail
stir|Use a spoon in tea|Porridge maker’s action behind bars?
stone|Something to skim across a lake|Fourteen pounds
stop|Red light’s message|Bus’s place
stopped|Came to a halt|Like Grandfather’s clock, never to go again
stork|Baby-delivering bird|Long-legged bird on a chimney
storm|Thunder and lightning|Something brewed in a teacup
stormy|Like bad weather at sea|Kind of night to begin a novel
story|What’s read at bedtime|What a liar or a novelist tells
storyteller|One saying “Once upon a time”|Hans Christian Andersen, for one
strain|Drain the pasta|Pull a muscle
strange|Odd|Marvel doctor
straw|Milkshake sipper|The last one is too much
strawberry|Wimbledon fruit|Fruit in the Beatles’ fields forever
stream|Small river|Watch online without downloading
street|Coronation, for one|Elm, in a nightmare
stretch|Yawner’s action|Kind of limousine
strict|Like a stern teacher|Allowing no nonsense
strike|Stop work in protest|All ten pins down
string|Kite flyer’s need|Violin part, or a kind of bean
strip|Take off your clothes|Football kit, or a comic feature
strong|Like Hercules|Able to lift cars, say
stuck|Unable to move|Like Pooh in Rabbit’s front door
student|University member|One often in debt after three years
studio|Place to record music|Artist’s workplace
study|Read for an exam|Sherlock’s was in scarlet
stuff|Fill a turkey|Things in general
sty|Pig’s home|Very messy bedroom
style|Fashion|Gangnam dance feature
submarine|Underwater boat|It’s yellow, for the Beatles
submit|Hand in|Give in to a wrestler
subway|New York underground|Path below the road
success|It goes to one’s head|A triumph
sudden|Without warning|Kind of death in extra time
sugar|Sweet stuff for tea|One lump or two?
sum|Adding exercise|Total
summer|Season for ice cream|Accountant doing addition?
sun|Star that warms us|Tanner’s need
sunday|Roast dinner day|U2’s bloody day
sunflower|Tall yellow plant|Van Gogh subject
sunglasses|Beach eyewear|Shades
sunny|Good for a picnic|Kind of side for a fried egg
sunrise|Early morning sight|East’s daily show
sunset|End of the day|Cowboy’s place to ride into
super|Brilliant|Man’s front, for a hero
supermarket|Tesco, for one|Trolley’s place
support|Hold up|Tights type, or back a team
surface|Top of the water|Come up from a dive
surfer|Wave rider|Person on the web or a board
surgeon|Operating theatre worker|One with a cutting job
surname|Smith or Jones|It comes last, for most of us
surprised|Not expecting it|Caught out, like a secret party’s guest
swamp|Shrek’s home|Boggy place for an alligator
swan|White river bird|Ugly duckling, eventually
swap|Exchange|What football sticker collectors do
swarm|Lots of bees|Buzzing crowd
swear|Use bad words|Promise solemnly, or curse
sweater|Warm jumper|One perspiring in wool?
sweep|Use a broom|Dick Van Dyke’s chimney role
sweet|Toffee, for one|Like revenge
swim|Do the crawl|Cross the Channel the hard way
swimmer|Channel crosser, sometimes|One doing lengths
swing|Playground seat|Glenn Miller’s jazz
switch|Light’s on and off button|Change over
sword|Knight’s weapon|Pen’s weaker rival
symbol|Dove, for peace|It sounds like a drum kit’s crash
syrup|It goes on pancakes|Golden stuff in a green tin
table|Dinner goes on it|Times to learn at school
tackle|Rugby move|Fishing gear
tag|Playground chasing game|Price label
tail|A dog wags it|Manx cat’s missing part
take|Accept|Clapperboard’s word before one
taken|Not free, like a seat|Like the road less travelled, by Frost
tale|Story|Something a dog could never wag?
talent|Natural skill|Britain’s got it
tall|Like a giraffe|Hard to believe, like a story
tame|Not wild|What Petruchio did to the shrew
tan|Holiday skin colour|Souvenir from the beach
tango|Argentinian dance|It takes two
tank|Goldfish container|Army vehicle for fish?
tap|Bath water comes from it|Kind of dance
tape|Sticky strip|Winning runner breaks it
tar|Sticky black road material|It might have feathers added
target|Archer’s aim|Bullseye’s place
taste|Tongue’s sense|There’s no accounting for it
tax|Money for the government|As certain as death
tea|Drink made with leaves|Four o’clock meal
teach|Work in a school|You can’t do this to an old dog with new tricks
teacher|Classroom worker|Miss Honey, for one
team|Eleven footballers|There’s no I in it
tear|It falls from an eye|Rip
teaspoon|Smallish stirrer|Five millilitres
technology|Computers and gadgets|Silicon Valley’s business
teen|Person of fifteen, say|Adolescent
teenage|Between twelve and twenty|Like mutant ninja turtles
teeth|Dentist’s concern|They come out at night, in a glass
telephone|Bell’s invention|Hold this for a stranger’s call
telescope|Stargazer’s need|Galileo’s instrument
television|Box in the living room|Baird’s invention
tell|Give information|Swiss apple shooter
temper|What angry people lose|It’s lost, but nobody looks for it
temperature|What a thermometer measures|It’s high when you’ve got a fever
temple|Greek ruin|Place at the side of the head
ten|Fingers on two hands|Number on Downing Street’s best-known door
tennis|Wimbledon game|There’s love in this game
tenor|Pavarotti, for one|Voice above baritone
tense|Past or future|Not relaxed
tent|Camper’s shelter|Bake Off’s place
tenth|One of ten equal parts|After the ninth
term|School period|Word
terrace|Row of joined houses|Football fan’s old standing place
terrible|Really awful|Like Ivan
terrier|Jack Russell, for one|Yorkshire’s small barker
territory|Land belonging to a country|Animal’s marked patch
test|Exam|Five-day cricket match
text|Send a message by phone|Words on a page
than|Word used in comparisons|More ... enough
that|Not this|The other one
theatre|Place to see a play|Surgeon’s place
theft|Stealing|Burglar’s crime
their|Belonging to them|Not our
them|Those people|Not us
theme|Tune at the start of a programme|Kind of park with rides
then|After that|Now’s partner
theory|Darwin’s idea|Learner driver’s first test
there|Not here|Over in that place
thermometer|It shows the temperature|Fahrenheit’s invention with mercury
thief|Bag snatcher|The knave of hearts, after the tarts
thing|Object|It’s not a person
thirst|Need for a drink|Desert traveller’s problem
thirsty|Needing a drink|Like the crow in Aesop’s fable
this|The one here|Not that
thorn|Rose’s sharp part|Androcles removed one from a lion
those|Not these|The ones over there
thought|What’s on your mind|A penny buys it
three|Blind mice number|Musketeers, before D’Artagnan
throat|Frog’s place when you’re hoarse|Tie’s place
throne|King’s seat|Game prize for the Starks and Lannisters
through|In one side and out the other|What Alice went, with the looking glass
throw|Chuck|Sofa’s cover
thunder|Noise that follows lightning|Sound from Thor
tiara|Princess’s headwear|Bride’s sparkling band
tick|Mark for a correct answer|Clock’s sound
ticket|Train traveller’s need|Traffic warden’s gift
tide|It goes in and out|Moon’s effect on the beach
tidy|Neat|Put toys away
tie|Office worker’s neckwear|Draw
tiger|Large striped cat|One who came to tea
tight|Hard to undo|Mean with money
timber|Lumberjack’s shout|Shipbuilder’s wood
time|Clock’s information|It waits for no man
timer|Egg boiler’s need|Kitchen beeper
timetable|It shows when lessons are|Bus stop information
tin|Metal used for cans|Baked beans’ home
tiny|Very small|Crutch-carrying Tim’s description
tip|Money for a waiter|Useful bit of advice
tire|Get sleepy|Lose energy
tired|Needing sleep|Ready for bed
tissue|Something for a runny nose|One of a boxful for weepies
title|Sir or Lady|Name of a book
toad|Frog’s warty cousin|Mole and Ratty’s motoring friend
toast|It pops up at breakfast|Raise your glasses to it
today|The present|Yesterday’s tomorrow
toe|Part of the foot|This little piggy
toffee|Sticky brown sweet|It’s round an apple at the fair
together|Not apart|“Come ...”, as the Beatles sang
toll|Bridge crossing charge|Bell’s sad sound
tomato|Ketchup’s main ingredient|Fruit that’s never in a fruit salad
tomb|Pharaoh’s burial place|Pyramid’s purpose
tomorrow|The day after today|Annie’s sunny song
ton|A hundred runs|Heavy weight
tonic|Gin’s partner|It does you good with gin
tonight|This evening|West Side Story song for later
too|As well|Excessively
took|Grabbed|Removed
tool|Hammer or spanner|A bad workman blames his
tooth|Something left under a pillow|Fine feature of a comb
toothache|Reason to see a dentist|Molar misery
top|Highest part|Spinning toy
topic|Subject|Something to discuss
topping|Cheese on a pizza|Marshmallows on hot chocolate
torch|Camper’s light|Olympic runner’s burden
torn|Ripped|Undecided
tornado|Dorothy’s way to Oz|Twister
total|Final amount|Kind of eclipse
toucan|Bird with a huge colourful beak|Guinness advert bird
tour|Band’s series of concerts|Guide’s offering
tourist|Holiday visitor|One taking pictures of Big Ben
tournament|Wimbledon, for one|Jousting event
towards|In the direction of|On the way to
towel|Beach item|It’s thrown in by a loser
tower|Eiffel’s creation|Rapunzel’s prison
town|Bigger than a village|Where the country mouse’s cousin lives
toy|Teddy or doll|Children’s box filler
tractor|Farm vehicle|One pulling a plough
trade|Buying and selling|Carpentry, for example
trader|Stock market worker|Stall holder
traffic|Jam on the road|Lights to stop it
trail|Hansel’s crumbs, for example|Hiker’s path
train|It runs on rails|Bride’s dress may have one, as does Euston
trainer|Running shoe|Racehorse’s boss
trait|Personality feature|Kindness or meanness
tramp|Lady’s friend, in a Disney film|Charlie Chaplin’s role
trampoline|Bouncy garden item|Springs and nets are found on it
trap|Catch a mouse with it|Shut your mouth!
trapeze|Circus swing|High flyer’s bar
travel|Go on a journey|It broadens the mind
trawl|Fish with a big net|Search through thoroughly
tray|It carries tea things|Waiter’s need
treacle|Sticky dark syrup|Tart filling, or Cockney sweetheart
treasure|Pirate’s chest contents|X marks its spot
treat|Trick’s alternative|Doctor’s job
treaty|Peace agreement|Versailles signing
tree|Oak or elm|Diagram of a family, with branches
trend|Latest fashion|What hot topics do online
trial|Court case|Error’s partner
triangle|Three-sided shape|Bermuda’s mysterious shape
tribe|Group led by a chief|The Iceni, for one
tried|Had a go|Tested’s partner
trim|Slight haircut|Tidy up the hedge
trio|Group of three|The Three Tenors, for example
trip|Short journey|Catch your foot and fall
triple|Three times as much|Kind of jump in athletics
troll|Bridge creature in a fairy tale|Online troublemaker
troop|Group of monkeys|Scouts’ group
trophy|Winner’s cup|It’s kept in a football club’s cabinet
trouble|Naughty child’s fate|Strife’s partner in Cockney rhyme
trout|Spotted river fish|Schubert’s fishy quintet
truce|Agreement to stop fighting|Christmas Day event of 1914
truck|American lorry|Something to have none of
true|Not false|Like north, or a story that happened
trump|Card suit that beats the others|Card that can beat an ace
trumpet|Brass instrument|Louis Armstrong’s was often blown
trunk|Elephant’s nose|Large case, or a tree’s body
trust|Believe in|National organisation with tea rooms
truth|What a witness must tell|It’s stranger than fiction
try|Have a go|Score at Twickenham
tub|Ice cream container|Bath
tuesday|Pancake day|Ruby for the Rolling Stones
tug|Small, strong boat|Pull, as in war
tulip|Dutch spring flower|One from Amsterdam, in song
tuna|Fish in a sandwich|Jacket potato’s fishy filling
tune|Whistler’s output|Fix a piano
tunic|Roman’s garment|Roman soldier’s top
tunnel|Way through a mountain|Light’s place at the end
turkey|Christmas bird|Istanbul’s country
turn|Go round a corner|Player’s go
turnip|Baldrick’s favourite vegetable|Root that turns up in a stew
tutor|Private teacher|One helping with A levels
twelfth|Shakespeare’s night|August’s glorious day
twelve|Months in a year|Angry men, or drummers drumming
twenty|Score|Two tens
twice|Two times|Once bitten, how often shy?
twig|Small branch|Suddenly understand on the tree?
twin|One of two born together|Romulus or Remus
twist|Turn a jar lid|Chubby Checker’s dance
two|A couple|How many it takes to tango
type|Use a keyboard|Sort
ugly|Not pretty|Like Cinderella’s sisters
ulcer|Sore place in the mouth|Stomach trouble
umbrella|Rainy day need|Mary Poppins’s flying aid
umpire|Tennis official|One in white coat who raises a finger
uncle|Father’s brother|Bob, in a saying
under|Beneath|Not old enough, or down
understand|Know what something means|Get the message
undo|Unfasten|Take back the last move
unhappy|Sad|Down in the dumps
unicorn|Horse with one horn|Lion’s royal partner
uniform|School clothes|It’s between tango and victor
union|Workers’ group|Jack’s flag, first part
unique|One of a kind|Like every fingerprint
unit|Metre or kilogram|Kitchen cupboard
unite|Join together|What workers of the world should do
universe|All of space|Miss, in a beauty contest
university|Oxford or Durham|One of two in the Boat Race
unknown|Not famous|Kind of soldier
unlock|Open with a key|Get to the next level
unlucky|Like thirteen|Breaking a mirror, perhaps
until|Up to the time when|Not before
upon|On top of|Stratford’s link to Avon
upper|Kind of deck on a bus|Part of a shoe above the sole
upset|Sad|Knock over an apple cart
urban|Of the city|Like foxes among dustbins
use|Put to work|Employ
used|Second-hand|Accustomed (to)
useful|Handy|Like a Swiss Army knife
useless|No good at all|Like a chocolate teapot
user|Person on a computer|Name before password, perhaps
usual|Normal|What a regular orders at the bar
vacation|American’s holiday|Trip for a New Yorker
vague|Not clear|Woolly
vain|Too proud of one’s looks|Mirror lover’s description
value|What something is worth|What cynics don’t know, said Wilde
vampire|Dracula, for one|Buffy’s enemy
van|Delivery vehicle|White one, for a notorious driver
vanilla|Ice cream flavour|Plain as an ice cream
variety|Spice of life|Royal show type
vast|Extremely big|Like outer space
vegan|Person who eats no animal products|One saying no to cheese
vegetable|Carrot or cabbage|Marrow, not a mineral
vehicle|Car or lorry|Anything from a tank to a tricycle
velvet|Soft, smooth fabric|Royal robe material
venison|Deer meat|Dear meat, by the sound of it
verb|Word like run or jump|Doing word
version|One form of something|King James’s was authorised
very|Extremely|Quite a lot more than quite
vest|Garment under a shirt|Bruce Willis’s Die Hard top
vet|Animal doctor|One who sees sick pets
victory|Win|V sign’s meaning
view|What you see from the window|A room with one costs more
villa|Holiday home in Spain|Aston’s place
village|Smaller than a town|People with a hit called YMCA
villain|Pantomime baddie|One who’s hissed at
vine|Grapes grow on it|Tarzan’s transport
vintage|Kind of old car or wine|Like clothes from a retro shop
vinyl|Records are made of it|Old music material that’s back in fashion
viola|Slightly larger violin|Twin in Twelfth Night
violent|Using force|Like Tarantino’s films
viper|Poisonous snake|Nasty nest’s occupant
visa|Traveller’s stamp|Passport addition
visible|Able to be seen|Not hidden
visit|Go to see|Drop in on
visitor|Guest|Away team
vital|Extremely important|Kind of statistics
vitamin|C, for example|Orange’s C
vivid|Bright and clear|Like a memorable dream
vocal|Of the voice|Kind of cords
volcanic|Like Iceland’s landscape|Like pumice or ash
volcano|Mount Etna, for one|Mountain that blows its top
volume|Loudness control|One book in a set
volunteer|Unpaid charity worker|One stepping forward
vote|Choose a politician|Put a cross in the box
voucher|Gift for a shopper|Money-off paper
vow|Solemn promise|It’s exchanged at weddings
vowel|A, E, I, O or U|Contestant’s request to Rachel Riley
wag|What a happy dog’s tail does|Joker
wage|Weekly pay|Pay to carry on, as war
wagon|Wild West vehicle|What a teetotaller is on
waist|Belt’s place|It’s between the ribs and hips
wait|Stand in a queue|What time doesn’t do
waiting|What queues are for|What two tramps did for Godot
walrus|Sea animal with tusks|“I Am the ...”, sang Lennon
wand|Fairy godmother’s stick|It chooses the wizard at Hogwarts
war|Fighting between countries|It’s not peace
wardrobe|Way into Narnia|Place for hangers
warm|Between cool and hot|Getting closer to the hidden object
warning|Red triangle sign’s message|Amber weather alert
warrior|Fighter|Boudica, for one
was|Used to be|Is no longer
wash|Clean with soap and water|Laundry
washing|It’s hung on a line|Monday’s chore
wasp|Black and yellow stinger|Jam sandwich pest
waste|Use badly|Haste makes it
watch|It’s worn on the wrist|See television
water|It comes from taps|You can lead a horse to it
waterfall|Niagara, for example|River’s big drop
watermelon|Big green fruit with red flesh|Pip-spitter’s fruit
wax|Candle material|Partner of wane
way|Route|Where there’s a will, there’s this
wealth|Lots of money|Smith wrote about that of nations
wear|Have on|“... and tear”
weary|Very tired|Worn out
weather|Subject for British small talk|Forecaster’s concern
web|Spider’s trap|Net that’s worldwide
webcam|Zoom caller’s need|It might catch you in your pyjamas
website|Internet place|It has a home page
wed|Get married|Hitched
wedding|Bride’s big day|Four of them came with a funeral
wednesday|Middle of the working week|Addams family daughter
weekend|Saturday and Sunday|Craig David was chilling by its end
weekends|Saturdays and Sundays|Fridays come before them
weigh|Use the scales|Find out how heavy
weight|What scales measure|Dieter’s concern
welcome|Doormat’s word|You’re this, after thanks
well|Wishing place|Not ill
were|Used to be|Beginning of the wolf
west|Where the sun sets|Wild place for cowboys
western|Clint Eastwood film|Like John Wayne’s films
wet|Soaked|Like fresh paint
whale|Moby Dick, for one|Jonah’s lodging
what|Question word|Pardon?
wheat|Flour comes from it|Farmer’s golden crop
wheel|Hamster’s exercise item|It shouldn’t be reinvented
wheelchair|Ramp user’s need|Paralympic basketball need
when|At what time|Question about time
where|In what place|Wally’s question
whip|Lion tamer’s need|Beat cream
whisper|Speak very softly|Careless sound from George Michael
whistle|Referee’s need|It’s wet by a drink
who|Doctor in a police box|Question for a knocker
whose|Belonging to which person|Question of ownership
why|For what reason|Small child’s favourite question
wide|Broad|Ball too far from the batsman
widow|Woman whose husband has died|Black spider
width|Distance across|Short swim in the pool
wife|Married woman|Henry VIII’s sixth part
wig|False hair|Judge’s headgear
willing|Happy to help|Barkis’s state in David Copperfield
win|Come first|Beat everyone else
windows|House openings|Bill Gates’s system
winner|Person who comes first|One takes it all, sang Abba
wipe|Use a cloth on|Clean the table
wisdom|Owl’s quality|Kind of tooth
wish|Make one when you blow out candles|Genie’s gift
wit|Clever humour|Oscar Wilde had plenty
within|Inside|Not outside
without|Not having|Lacking
woe|Great sadness|Wednesday’s child is full of it
wolf|Red Riding Hood’s enemy|Eat greedily with the pack
woman|Adult female|Wonder superhero
won|Came first|Struck gold
wonder|Pyramids of Giza, for one|Stevie at the piano
woodpecker|Bird that hammers trees|Woody, for one
workman|He shouldn’t blame his tools|Man digging up the road
world|The whole Earth|Money makes it go round
worry|Feel anxious|What Bobby McFerrin said don’t do
worse|Less good|Not as good, but not the lowest
worst|Least good|Opposite of best
wrapper|Sweet’s cover|It’s left after the chocolate
wren|Tiny brown bird|Architect of St Paul’s
wrestle|Fight on a mat|Do what sumo men do
wrinkle|Line on an old face|What an iron removes
wrist|Watch’s place|Hand’s joint
written|Put on paper|Like a Dear John letter
wrong|Not correct|Like an X in a maths book
xylophone|Instrument with wooden bars|X, in a child’s alphabet
yacht|Expensive sailing boat|Ship for a millionaire
yak|Shaggy ox of Tibet|Talk on and on in the Himalayas?
yam|Sweet potato’s lookalike|Tropical root vegetable
yap|Bark like a small dog|Terrier’s noise
yard|Three feet|Scotland’s police place
yarn|Knitter’s thread|Long story, spun out
yawning|Sign of being tired|It’s catching when people are tired
year|Twelve months|It’s a leap when it’s longer
yeast|It makes bread rise|Brewer’s need
yell|Shout loudly|Raise the roof
yellow|Colour of a canary|Coward’s colour, or Coldplay’s hit
yes|Word of agreement|It’s not no
yesterday|The day before today|When Paul McCartney’s troubles seemed so far away
yet|Up to now|Still to come, as in “not ...”
yield|Give way|Crop produced
yoga|Exercise with a mat|Downward dog’s class
yogurt|Creamy food in a pot|Culture found in the fridge
yolk|Yellow part of an egg|It’s not the white
yorkshire|County of puddings|Emmerdale’s county
young|Not old|Like lambs and puppies
your|Belonging to you|Not my
youth|Time before you’re grown up|It’s wasted on the young
zebra|Striped animal|Crossing animal
zero|Nothing|Countdown’s end
zip|Jeans fastener|Nothing to do with your flies?
zoo|Where to see lions and monkeys|Home behind bars`;
