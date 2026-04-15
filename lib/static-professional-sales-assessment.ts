export type AssessmentAnswerInput = { questionId: number; optionId: number };

export const STATIC_PROFESSIONAL_SALES_QUESTION_COUNT = 15;

export const PROFESSIONAL_SALES_MODEL_KEYS = [
  "empathyScore",
  "confidenceScore",
  "resilienceScore",
  "objectionHandlingScore",
  "proactivityScore",
  "assertivenessScore",
  "learningAgilityScore",
  "processDisciplineScore",
  "communicationScore",
] as const;

export type ProfessionalSalesModelScores = {
  [K in (typeof PROFESSIONAL_SALES_MODEL_KEYS)[number]]: number;
};

export const PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT = 65;

export function averageProfessionalSalesModelScores(
  modelScores: ProfessionalSalesModelScores,
): number {
  const values = Object.values(modelScores);
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

type Weights = Partial<Record<(typeof PROFESSIONAL_SALES_MODEL_KEYS)[number], number>>;

type StaticOption = { optionId: number; text: string; w: Weights };

type StaticQuestion = { questionId: number; text: string; options: StaticOption[] };

function opt(id: number, text: string, w: Weights): StaticOption {
  return { optionId: id, text, w };
}

export const STATIC_PROFESSIONAL_SALES_QUESTIONS: StaticQuestion[] = [
  {
    questionId: 1,
    text: "You're functioning as a sales agent for a business that offers business consulting. You have scheduled a meeting with a potential customer who has expressed interest.\n\nFrom the first moment, the customer seems alienated and expresses a blatant lack of trust—in you, your company and your solution.\n\nHow will you manage the sale?",
    options: [
      opt(
        1,
        "Skepticism is natural; it does not disturb me. I will manage the sale as with any customer: present the solution, the benefits, and testimonials from satisfied customers.",
        {
          empathyScore: 2,
          confidenceScore: 2,
          resilienceScore: 4,
        },
      ),
      opt(
        2,
        "With all due respect, I have prospects who are truly interested in considering our solutions. I will stop the conversation and ask directly: why did you come to the meeting? Are you even interested in exploring if our solution can solve your challenges? Or did you come to prove to yourself that everyone is a fraud and so are we?",
        {
          empathyScore: 1,
          confidenceScore: 4,
          resilienceScore: 2,
        },
      ),
      opt(
        3,
        "It may prolong the sale (at the expense of other opportunities), but this is a classic case of a customer who has been burned in the past. My responsibility is to get to the root of the matter and show that we are different. I will tell them that I recognize their lack of trust and ask what led to it.",
        {
          empathyScore: 4,
          confidenceScore: 2,
          resilienceScore: 3,
        },
      ),
      opt(
        4,
        "If they lack trust in me, I will ask directly what is important to them, what they want to avoid, and what conditions need to be met for them to choose me. Based on their answers, I will adjust my presentation.",
        {
          empathyScore: 2,
          confidenceScore: 3,
          resilienceScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 2,
    text: "You're functioning as sales agents in a chain that offers appliances and products for outdoor kitchens.\n\nA customer who reached out cooperated fully, browsed the showroom with you, selected appliances and products, and requested an offer.\n\nDespite seeing the price of each product, and despite you offering him a quote with a significant discount due to the multiple products included, the customer says that his budget is about 30% short from your quote.\n\nHow will you proceed?",
    options: [
      opt(
        1,
        "If he saw the prices, then his reaction is nothing more than an attempt to lower the price. If I can lower the price, I will lower it as much as I can to increase the chances of a deal. If I can’t, I will suggest that he reduce products and/or devices from the offer to get closer to his budget.",
        {
          objectionHandlingScore: 1,
          empathyScore: 1,
          proactivityScore: 2,
        },
      ),
      opt(
        2,
        "There are prospects that need more security in their purchase decisions than others. I will reiterate the main features of each product and of the manufacturer, share product reviews and testimonials about us and our products, and show him the gap between how much it was supposed to cost him and the customized offer he received. If after all this it is still expensive for him, he probably expected an unrealistic outcome. I will reflect that and ask him how he plans to advance.",
        {
          objectionHandlingScore: 2,
          empathyScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        3,
        "I will ask him why he wants an outdoor kitchen in the first place, and why he chose the products and appliances he chose. I will tell him that he can choose cheaper alternatives, but emphasize that this usually comes with a price—either worse results, or accelerated wear and tear that will lead to frequent repairs or replacements.",
        {
          objectionHandlingScore: 3,
          empathyScore: 4,
          proactivityScore: 3,
        },
      ),
      opt(
        4,
        "I will ask him whether our offer is too high, or whether he does not have the budget. This way I will understand whether he really does not have the budget—then my focus is on the offer price and/or payment terms—or whether he does have the budget and is simply not willing to pay that much for what we are offering—then my focus will be on the perceived value of the offer content in his perspective.",
        {
          objectionHandlingScore: 4,
          empathyScore: 3,
          proactivityScore: 4,
        },
      ),
    ],
  },
  {
    questionId: 3,
    text: "You are a sales agent for a company that offers task management software.\n\nAlongside all your other sales processes (with other prospects), two particularly large companies told you mid-month that they wanted to move forward based on your offer.\n\nA few days before the end of the month, both of them inform you that they are not moving forward, each for a different reason. One halted because they decided to undergo a deep internal change, and until that process is complete, they're halting any outstanding collaborations. The other received an offer from one of the CEO's associates.\n\nThe deals fell through, even though you acted properly.\n\nHow would you react?",
    options: [
      opt(
        1,
        "There's nothing to do. This is how it works in sales. Sometimes deals are closed, and sometimes they don't. I'll move on because I have quotas to meet.",
        {
          resilienceScore: 4,
          communicationScore: 1,
          assertivenessScore: 3,
        },
      ),
      opt(
        2,
        "Although I acted properly, I'll try to retrace everything I've done and look for what I could've done better nonetheless.",
        {
          resilienceScore: 2,
          communicationScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        3,
        "I'll reach for each of the contacts in those companies and kindly ask what honestly happened and how we could have closed a deal nonetheless. At best, I might be able to change something to get them back to the negotiation table, and at worst, I'll learn from it and improve.",
        {
          resilienceScore: 3,
          communicationScore: 4,
          assertivenessScore: 3,
        },
      ),
      opt(
        4,
        "Large deals require more time and effort, and therefore when such a deal falls through, all the effort invested is lost as well. In the future, I will make sure to spread out my efforts and not focus only on deals of this size, so that my quotas won’t be affected.",
        {
          resilienceScore: 1,
          communicationScore: 2,
          assertivenessScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 4,
    text: "You are working as sales agents for a company that offers associate degree courses in musical professions—sound engineers, producers, recording artists, remixers, etc.\n\nYour sales process involves making initial phone contact with a prospect, qualification, and then inviting them to a meeting and a tour on the school campus.\n\nYou made initial contact with a prospect who insists on receiving your price over the phone instead of coming to the campus for a meeting.\n\nHow would you react?",
    options: [
      opt(
        1,
        "I value straightforward customers, and his request also serves my own interest, because if he doesn’t have the budget, he’ll be wasting my time as well as his own. I’ll give him the price and then proceed according to his response.",
        {
          empathyScore: 2,
          objectionHandlingScore: 2,
          confidenceScore: 2,
        },
      ),
      opt(
        2,
        "If I mention the price too early, he won’t have the value he’ll be getting from us to compare to the price, only the number itself. On the other hand, if I insist that he comes without telling him what he wants to know, he’ll just close off even more. Therefore, I’ll try to satisfy him with a price range and attempt to motivate him to accept the meeting.",
        {
          empathyScore: 3,
          objectionHandlingScore: 3,
          confidenceScore: 2,
        },
      ),
      opt(
        3,
        "I’ll tell him the price and that now he has the number, but he doesn’t have the slightest idea of what he’s getting in return for that price. This information is essential for him to make a comparison and understand whether it’s right for him or not, and to get that information, he is invited to a meeting.",
        {
          empathyScore: 2,
          objectionHandlingScore: 4,
          confidenceScore: 3,
        },
      ),
      opt(
        4,
        "I will ask the customer if this is how he would choose a surgeon, so that he understands there are purchases where price is not the main consideration. I will tell him that we are not the cheapest, and I will show him cases where our graduates have been more successful than others.",
        {
          empathyScore: 1,
          objectionHandlingScore: 2,
          confidenceScore: 4,
        },
      ),
    ],
  },
  {
    questionId: 5,
    text: "You are a sales agent for a well-known brand that offers gym memberships.\n\nA customer went through your sales process, purchased a membership, and after a month and a half sent you an email saying he wants to cancel the membership because, according to him, you promised him something and did not deliver (which is not true).\n\nHow would you react?",
    options: [
      opt(
        1,
        "I’m straight as an arrow, and there are quite a few people who look for ways to exploit any system. I’ll look for the records of our conversations, present him with the relevant parts, tell him that he’s mistaken, and that I won’t be able to cancel his membership.",
        {
          empathyScore: 2,
          resilienceScore: 3,
          assertivenessScore: 2,
        },
      ),
      opt(
        2,
        "I’m straight as an arrow, and there are quite a few people who look for ways to exploit any system. I’ll look for the records of our conversations and ask my manager to show them to the customer. With all due respect, my role is to close deals, not to retain confused customers.",
        {
          empathyScore: 1,
          resilienceScore: 1,
          assertivenessScore: 1,
        },
      ),
      opt(
        3,
        "Although this isn't my responsibility, I will reach the customer and ask him exactly what he remembers, because I went over the records of our conversations and there was no such promise. Maybe he misunderstood me, maybe he’s confusing me with someone else, or maybe he’s just trying to get more out of me.",
        {
          empathyScore: 2,
          resilienceScore: 2,
          assertivenessScore: 2,
        },
      ),
      opt(
        4,
        "I will reach the customer and tell him that whether it’s correct or not, I’d like to understand the purpose of what he feels is missing which he’s insisting on now. This will open a new sales conversation, which in any case will end with a more precise solution for the customer and leave him satisfied. It may involve another conversation with a customer I’ve already finished with, but it’s important to me that he’s satisfied.",
        {
          empathyScore: 4,
          resilienceScore: 4,
          assertivenessScore: 3,
        },
      ),
    ],
  },
  {
    questionId: 6,
    text: "You act as a sales agent for a very popular car importer.\n\nA client calls and says that he is the manager of a fleet division of a public company that you're unfamiliar with. He says the company is looking to purchase 35 vehicles and insists that you come to meet him at his offices (120 km from you), on Friday at 10:00 AM, and that your VP of Sales will join the meeting.\n\nHow would you react?",
    options: [
      opt(
        1,
        "I will reach out to my manager immediately. I do not want to be the sole responsible for such a deal falling through, and the client has explicitly requested managerial involvement.",
        {
          confidenceScore: 1,
          objectionHandlingScore: 1,
          proactivityScore: 2,
        },
      ),
      opt(
        2,
        "I will tell the customer that with all due respect, whether it is one vehicle, 50 or 500, we will be happy to host him in our offices and introduce him to anyone he wants here, but we have no intention of sending out a high-level delegation—especially outside of operating hours—based on a phone conversation.",
        {
          confidenceScore: 4,
          objectionHandlingScore: 2,
          proactivityScore: 1,
        },
      ),
      opt(
        3,
        "I will ask the prospect why he insists that we come to him and why he insists on having our VP of Sales present. I will remind him that our VP of Sales usually sits in the office, going in and out of management meetings, whereas I manage sales processes daily. Therefore, I truly master the material and can provide much more information than the VP of Sales.",
        {
          confidenceScore: 3,
          objectionHandlingScore: 3,
          proactivityScore: 2,
        },
      ),
      opt(
        4,
        "I will tell the prospect that his request is very unusual, and if it’s important to him, I suggest that we start with a preliminary video call (Zoom), so that all parties can assess how it should be best to move forward in cooperation.",
        {
          confidenceScore: 2,
          objectionHandlingScore: 4,
          proactivityScore: 4,
        },
      ),
    ],
  },
  {
    questionId: 7,
    text: "You are acting as a sales agent in a company that sells office furniture.\n\nA customer is conducting a thorough sales process with you, during which he requested a proposal whose contents amount to 147,800 NIS.\n\nThroughout the process he has been cooperative, hasn’t argued about prices, and is even willing to pay a down payment.\n\nThe issue is—every week he asks to update the proposal: to remove a little, to add a little.\n\nThis is already the 6th proposal you’ve been asked to revise and send him.\n\nHow would you respond?",
    options: [
      opt(
        1,
        "Honestly, for a deal worth 147,800 NIS, he’ll get as many proposals as he wants. I have no intention of providing him with reasons to reconsider a deal with us.",
        {
          assertivenessScore: 4,
          processDisciplineScore: 2,
          proactivityScore: 1,
        },
      ),
      opt(
        2,
        "I’ll give the customer the pricing formula for each item so that he can understand the scope of his order on his own, and I’ll agree with him that once he finalizes it, he can come back to me and I’ll issue a proposal to complete the order.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        3,
        "Although he didn't ask for it, I’ll approach the customer and ask him to involve me in any considerations that are leading him to make so many changes to the proposal. I’ll tell him that this is actually my area of expertise and I’d be happy to help him.",
        {
          assertivenessScore: 3,
          processDisciplineScore: 4,
          proactivityScore: 4,
        },
      ),
      opt(
        4,
        "I was hired to sell, not for completing administrative tasks (which come at the expense of other prospects). I’ll try to hint to the prospect that each proposal takes time, which comes at the expense of other prospects, and I’ll try to offer him some kind of limited-time benefit in order to motivate him to make up his mind.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 1,
          proactivityScore: 1,
        },
      ),
    ],
  },
  {
    questionId: 8,
    text: "You are sales agents for a large and well-known insurance company.\n\nA customer asked for details about professional liability insurance for himself and his office employees.\n\nEverything went smoothly, and the customer purchased the insurance.\n\nAt the end of the conversation, you asked how he manages his employees’ social benefits contributions (a service you can also provide), and he replied that he has a competing insurance agent who takes care of that and that he is satisfied with him.\n\nHow would you react?",
    options: [
      opt(
        1,
        "“Stealing” a customer from a competitor is not ethical. I’ll reply that I’m happy for him, and that if he ever wants to hear a counter-offer, I’ll be glad to look into it for him.",
        {
          empathyScore: 3,
          objectionHandlingScore: 1,
          proactivityScore: 1,
        },
      ),
      opt(
        2,
        "I have quotas to meet. I’ll ask the customer if he’s receiving from the competitor everything that policyholders in the company I work for do, with the aim of “helping” him decide to switch to us.",
        {
          empathyScore: 1,
          objectionHandlingScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        3,
        "I have quotas to meet, but I also have ethics. I’ll try to find out what he’s not satisfied with, and offer him to get that from us.",
        {
          empathyScore: 2,
          objectionHandlingScore: 3,
          proactivityScore: 3,
        },
      ),
      opt(
        4,
        "I’ll wait for developments in the market, and call him when one occurs in order to demonstrate professional superiority, hopefully so that he understands that we're better.",
        {
          empathyScore: 4,
          objectionHandlingScore: 2,
          proactivityScore: 4,
        },
      ),
    ],
  },
  {
    questionId: 9,
    text: "You are sales agents in a financial consulting company.\n\nYou had an initial conversation with a perfect customer—he owns a successful business, earns very well, and doesn’t really know how to manage his money properly. On top of that, he lives close to your offices.\n\nYou scheduled a meeting with him, and he didn’t show up. You called him, he apologized, saying it slipped his mind, and asked to reschedule.\n\nYou scheduled another meeting, and again he didn’t show up. You called him, he apologized, said he had an unexpected emergency, and asked to reschedule.\n\nHe also didn’t show up for the third meeting.\n\nHow would you proceed?",
    options: [
      opt(
        1,
        "He shows interest, answers the phone, and he knows he’s in the wrong because he apologizes. As long as there’s willingness on his side, there will be on mine too. I’ll keep trying until he comes.",
        {
          assertivenessScore: 4,
          objectionHandlingScore: 2,
          resilienceScore: 4,
        },
      ),
      opt(
        2,
        "He flakes because he isn’t committed. I’ll tell him that I won’t be able to schedule with him again without some sort of deposit on his part.",
        {
          assertivenessScore: 2,
          objectionHandlingScore: 2,
          resilienceScore: 2,
        },
      ),
      opt(
        3,
        "He flakes because he feels he has nothing to lose. I’ll tell him that I’m preparing a unique benefit for him, but I can only grant it if he attends the meeting.",
        {
          assertivenessScore: 3,
          objectionHandlingScore: 4,
          resilienceScore: 3,
        },
      ),
      opt(
        4,
        "He flakes because it doesn’t hurt him enough. I’ll tell him that I’ll stop trying to schedule with him, and when his priorities change, I’ll be happy to meet him. It’s better to invest time and effort with prospects who have more urgent needs.",
        {
          assertivenessScore: 1,
          objectionHandlingScore: 1,
          resilienceScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 10,
    text: "You are sales agents for a company that offers weight-loss coaching.\n\nYour manager has been telling you for several days that he’s listening to your calls and it seems that you’re deviating from the script. He says there are too many calls where you end the conversation because the prospect tells you he wants to think it over, consult, or compare—instead of pressing him on the reasons why he wants to lose weight and closing the sale on the spot.\n\nHow would you respond?",
    options: [
      opt(
        1,
        "I will ask my manager for assistance with exercises and simulations, until I can manage the sale the way he expects me to.",
        {
          learningAgilityScore: 4,
          processDisciplineScore: 2,
          communicationScore: 4,
        },
      ),
      opt(
        2,
        "I’ll remind my manager that I was hired to sell, not to read from a script like a parrot. I’ll tell him that I have my own ways of managing sales, that I’m meeting my targets, and that if that’s not enough for him, he can let me go.",
        {
          learningAgilityScore: 1,
          processDisciplineScore: 1,
          communicationScore: 1,
        },
      ),
      opt(
        3,
        "I will explain to my manager that I control the script, but that I adapt myself to each prospect, conversation style, communication style, and all circumstances. I will tell him that I expect him to trust me and that if I let a client go, I did so after consideration.",
        {
          learningAgilityScore: 2,
          processDisciplineScore: 2,
          communicationScore: 2,
        },
      ),
      opt(
        4,
        "In the next 10 sales calls, I will act exactly according to the script, and compare the results to the 10 sales before them, so that it will be clear to both me and my manager what works better.",
        {
          learningAgilityScore: 3,
          processDisciplineScore: 4,
          communicationScore: 3,
        },
      ),
    ],
  },
  {
    questionId: 11,
    text: "You are sales agents in a company that provides IT solutions for businesses—both sales and service.\n\nYou made initial contact with someone who left their details, and it turns out he is the COO of a well-known public company who is interested in switching from their current provider.\n\nThis is a deal worth tens of thousands of NIS per month, even before the initial renewal of equipment and systems worth several hundred thousand (which the potential customer is already paying the competitor for).\n\nThe chemistry between you and the prospect is electric, he hears from you everything he hopes to hear, and things are moving toward closing.\n\nYour manager heard about this and requested to join these calls due to the deal’s strategic importance for the company.\n\nHowever, the chemistry with him doesn’t click.\n\nYou feel that your manager’s involvement is pushing the customer away, and you suspect it may affect the likelihood of closing, and at the very least, the deal size.\n\nHow would you handle this?",
    options: [
      opt(
        1,
        "I’ll approach my manager and demand that he stops interfering. Beyond harming the potential deal for the company I work for, it also harms my commission, and no one will come between me and my commission.",
        {
          confidenceScore: 4,
          learningAgilityScore: 1,
          communicationScore: 1,
        },
      ),
      opt(
        2,
        "I’ll continue exactly as I have been. He’s the manager, he’s supposed to know what he’s doing, there may be considerations I’m not aware of driving him, and in any case he is responsible for the fate of this deal from the moment he got involved.",
        {
          confidenceScore: 1,
          learningAgilityScore: 4,
          communicationScore: 2,
        },
      ),
      opt(
        3,
        "I’ll approach the prospect and tell him that I feel he’s not satisfied with my manager’s involvement, but that he should feel free to share everything with me, and I promise that eventually I’ll make sure he gets what he needs.",
        {
          confidenceScore: 3,
          learningAgilityScore: 2,
          communicationScore: 3,
        },
      ),
      opt(
        4,
        "I’ll approach my manager and bring to his attention that I’ve noticed the prospect is less cooperative since he got involved. I’ll ask him how he wants to proceed and even offer a few suggestions, but he’s the manager, and the decision (and responsibility for its consequences) is his.",
        {
          confidenceScore: 3,
          learningAgilityScore: 3,
          communicationScore: 4,
        },
      ),
    ],
  },
  {
    questionId: 12,
    text: "You are sales agents for travel insurance. A super easy sale: hot leads, $9.90 per day for full coverage including private air transport for emergency surgeries back home.\n\nAfter 8 successful months in which you surpassed your quotas, in the past month, no matter how hard you try, it just isn’t working. You’re making more calls, managing more processes simultaneously, sticking to the script… and barely scraping the goals.\n\nHow would you act?",
    options: [
      opt(
        1,
        "So one month out of eight I’m barely reaching goals. So what? That’s how sales are—there are also slower months, and there’s no need to get worked up about it. And that’s one of the beauties of sales: whether I hit the targets or not, next month I start fresh.",
        {
          assertivenessScore: 4,
          processDisciplineScore: 1,
          communicationScore: 1,
        },
      ),
      opt(
        2,
        "I’m experiencing burnout, and that’s natural. I’ll approach my manager, explain that I suspect I’m experiencing burnout, and ask for help—to take a short break to clear my head, reduce my workload, disconnect me for a moment from the competition—and I’ll come back refreshed.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 3,
          communicationScore: 3,
        },
      ),
      opt(
        3,
        "A drop in performance doesn’t happen in a vacuum, and a sales agent who usually meets targets doesn’t just see a decline for no reason. If it happened to me, it’s likely to happen to others as well. I’ll look for where the failure is—the leads aren’t good enough, the targets aren’t realistic, the competition evolved—something definitely happened, and it needs to change.",
        {
          assertivenessScore: 2,
          processDisciplineScore: 4,
          communicationScore: 2,
        },
      ),
      opt(
        4,
        "A drop in performance is a common phenomenon, and in any case one of the main responsibilities of a sales manager is to assist in such cases. I’ll approach my manager and ask for help—call analysis, practice sessions, simulations. He has no less interest than I do in getting me back on track.",
        {
          assertivenessScore: 3,
          processDisciplineScore: 2,
          communicationScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 13,
    text: "You were hired as sales agents for an organization that offers coaching for parents of children with ADHD difficulties.\n\nYou chose this workplace, among other reasons, because it provides inbound leads.\n\nA few months later, and as part of an efficiency policy, the organization identified that the number of leads that hadn’t converted had accumulated to a significant volume. Therefore, it reduced marketing budgets to free up time for sales agents to contact older leads and try to engage them again, understanding that since their initial interest, the organization has updated its services which might now be a better fit.\n\nHow would you react?",
    options: [
      opt(
        1,
        "I chose this job because I don’t have the patience to deal with outbound leads, and I turned down other offers for that reason. I’ll tell my manager that with all due respect, I know how to deliver results with inbound leads (as I made clear from the start) and that I should be removed from these tasks.",
        {
          confidenceScore: 3,
          learningAgilityScore: 1,
          resilienceScore: 1,
        },
      ),
      opt(
        2,
        "True, it wasn't part of my job until now, but this is my workplace, it's what it needs, it's what my manager asked for, and it's what I'll do.",
        {
          confidenceScore: 2,
          learningAgilityScore: 4,
          resilienceScore: 2,
        },
      ),
      opt(
        3,
        "Outbound leads are a challenge, and I’m much more interested in the challenge. This is an opportunity to strengthen my ability to manage sales processes with outbound leads, and I’m still earning commissions anyway.",
        {
          confidenceScore: 4,
          learningAgilityScore: 3,
          resilienceScore: 4,
        },
      ),
      opt(
        4,
        "I chose this job because I’m less skilled with outbound leads, and I turned down other offers for that reason. I’ll approach my manager and ask him to take this into account and guide me on how to handle it without affecting my pay.",
        {
          confidenceScore: 1,
          learningAgilityScore: 2,
          resilienceScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 14,
    text: "You work as sales agents in an organization that offers high-tech courses.\n\nIn the past three weeks, you’ve been getting terrible leads. Some don’t even remember signing up, some “just wanted more information,” some don’t really understand the solution—and that’s before the crazy ones who left their details hoping you’d help them find an investor for their “revolutionary” idea (“the next Facebook”).\n\nYou approached your manager, who told you that he feels it too, but he’s struggling to prove to the marketing department that the problem lies with the leads and not with sales, and asked for your help.\n\nHow would you react?",
    options: [
      opt(
        1,
        "The department has a manager. Even more so if he feels the challenge too. I’m paid to manage sales, not to conduct monitoring and statistical analysis that comes at the expense of sales (and my salary). I’ll tell him I’d be happy to know what the source of the problem was once he discovers it.",
        {
          learningAgilityScore: 1,
          processDisciplineScore: 1,
          communicationScore: 1,
        },
      ),
      opt(
        2,
        "The only way to gain insights is through research. I’ll create a short questionnaire for every prospect I speak with, with questions like: why did you contact us? What did you see that made you interested in our courses? Of course, I’ll provide any information you want, but I’m interested in knowing what you already know about us, our courses, and the field. In addition to routine CRM updates, I’ll create an Excel file to document the leads I handle and the answers they provide. I’ll present the table to my manager, hoping it will help him argue with the marketing department.",
        {
          learningAgilityScore: 2,
          processDisciplineScore: 4,
          communicationScore: 4,
        },
      ),
      opt(
        3,
        "I am paid to manage sales, not to solve problems with leads, and no one compensates me for the decline in the quality of leads. I will add qualification questions (“fitness test”) to the first part of my script for each lead in order to spend as little time as possible on unsuitable leads, and the rest of the time I will reach out to past leads (which were of higher quality than the current leads).",
        {
          learningAgilityScore: 2,
          processDisciplineScore: 3,
          communicationScore: 3,
        },
      ),
      opt(
        4,
        "On one hand, quality of leads is not my problem. On the other hand, the consequences of this problem are—and my manager and I are in the same boat. I will tell him that I am at his disposal and will assist in whatever he sees fit.",
        {
          learningAgilityScore: 3,
          processDisciplineScore: 2,
          communicationScore: 2,
        },
      ),
    ],
  },
  {
    questionId: 15,
    text: "You are sales agents in a leading organization that offers a well-known CRM system.\n\nIn the last team meeting, the sales manager informs you that the development department has completed a 4-year project, through which the system now includes an advanced BI module involving GAI technology, and full client-side customization with GitHub integration.\n\nThe sales manager sends you a link to an internal training document created by the development and marketing departments that contains all the information.\n\nYou open the link, and let’s just say—you didn’t exactly come out smarter.\n\nHow would you handle this?",
    options: [
      opt(
        1,
        "If the organization doesn’t know how to properly train me to sell this blasphemy, I’ll continue selling exactly as I have been, and gradually, as the successes of others accumulate, I’ll learn from them too.",
        {
          learningAgilityScore: 1,
          processDisciplineScore: 1,
          proactivityScore: 2,
        },
      ),
      opt(
        2,
        "I’m the kind of person that if I encounter something I don’t understand, I can’t sleep at night until I become an expert. First, I’ll research the terminology and how it’s used in the business routine of the market. Then, I’ll request to speak with the development department so they can explain the uniqueness of their product compared to current alternatives—and then I’ll understand who it’s suitable for and how to communicate it. This may come at the expense of my sales, but it’s personally important to me.",
        {
          learningAgilityScore: 3,
          processDisciplineScore: 4,
          proactivityScore: 4,
        },
      ),
      opt(
        3,
        "I have goals to meet, and I can’t spend too much time on gibberish that I don’t understand at all. But I have a shortcut: I’ll ask the marketing department to produce an additional explanatory document, one that I can send to customers. If a customer asks questions, I’ll forward them to the development department for answers. This way, my workflow isn’t disrupted, and I also learn along the way.",
        {
          learningAgilityScore: 2,
          processDisciplineScore: 2,
          proactivityScore: 2,
        },
      ),
      opt(
        4,
        "This is another good example of why there's a manager. I will contact my manager, tell him that despite the explanatory document, I really don’t understand what the new module does and how it should be sold, and ask him to help me with it.",
        {
          learningAgilityScore: 4,
          processDisciplineScore: 2,
          proactivityScore: 2,
        },
      ),
    ],
  },
];

function emptyModelTotals(): ProfessionalSalesModelScores {
  return {
    confidenceScore: 0,
    objectionHandlingScore: 0,
    proactivityScore: 0,
    resilienceScore: 0,
    communicationScore: 0,
    processDisciplineScore: 0,
    learningAgilityScore: 0,
    empathyScore: 0,
    assertivenessScore: 0,
  };
}

const MAX_RAW_BY_MODEL: ProfessionalSalesModelScores = (() => {
  const max = emptyModelTotals();
  for (const q of STATIC_PROFESSIONAL_SALES_QUESTIONS) {
    for (const key of PROFESSIONAL_SALES_MODEL_KEYS) {
      const best = Math.max(0, ...q.options.map((o) => o.w[key] ?? 0));
      max[key] += best;
    }
  }
  return max;
})();

function toPercent(raw: number, maxRaw: number): number {
  if (maxRaw <= 0) return 0;
  return Math.min(100, Math.round((raw / maxRaw) * 100));
}

const questionById = new Map(
  STATIC_PROFESSIONAL_SALES_QUESTIONS.map((q) => [q.questionId, q]),
);

export function getStaticProfessionalSalesQuestionsPayload() {
  return STATIC_PROFESSIONAL_SALES_QUESTIONS.map((q) => ({
    questionId: q.questionId,
    text: q.text,
    options: q.options.map(({ optionId, text }) => ({ optionId, text })),
  }));
}

const STATIC_PROFESSIONAL_SALES_HEBREW_TEXT: Record<
  number,
  { text: string; options: Record<number, string> }
> = {
  1: {
    text: "אתם מתפקדים כסוכן מכירות של עסק שמציע יעוץ עסקי. קבעתם פגישה עם לקוח פוטנציאלי שהביע עניין.\n\nמהרגע הראשון הלקוח מביע חוסר אמון מופגן ובוטה – בכם, בחברה שלכם ובפתרון שלכם.\n\nאיך תנהלו את המכירה?",
    options: {
      1: "חשדנות זה טבעי, זה לא מרגש אותי. אנהל את המכירה כמו מול כל לקוח, אציג לו את הפתרון, את התועלות, ועדויות של לקוחות מרוצים.",
      2: "עם כל הכבוד, יש לי לידים שבאמת מעוניינים לבחון את הפתרונות שלנו. אעצור את השיחה ואשאל אותו ישירות – בשביל מה הגיע לפגישה? האם הוא בכלל מעוניין לבחון אם הפתרון שלנו יכול לפתור לו את האתגרים? או שהוא הגיע כדי להוכיח לעצמו שכולם נוכלים וגם אנחנו?",
      3: "יתכן שזה יאריך את המכירה (על חשבון לידים אחרים), אבל זה מקרה קלאסי של לקוח שנכווה בעבר, והאחריות שלי היא לרדת לשורש העניין ולהראות לו שאנחנו שונים. אגיד לו שאני מזהה את חוסר האמון שלו, ואשאל אותו מה הוביל לכך.",
      4: "אם יש בו חוסר אמון כלפיי, אשאל אותו באופן ישיר – מה חשוב לו, ממה היה רוצה להימנע, ומה התנאים שצריכים להתקיים כדי שיבחר בי. בהתאם לתשובות שלו – אתאים את הפרזנטציה שלי.",
    },
  },
  2: {
    text: "אתם מתפקדים כסוכני מכירות ברשת שמציעה מכשירים ומוצרים למטבחי חוץ.\n\nלקוח שפנה שיתף פעולה באופן מלא, טייל איתכם באולם התצוגה, בחר מכשירים ומוצרים וביקש הצעה.\n\nלמרות שראה את המחיר של כל מוצר, ולמרות שהצעתם לו הצעה עם הנחה משמעותית עקב הזמנה עם ריבוי מוצרים – הלקוח אומר שהתקציב שלו רחוק ב-30% בערך מההצעה שלכם.\n\nאיך תמשיכו?",
    options: {
      1: "אם הוא ראה את המחירים, אז התגובה שלו היא ניסיון להורדה במחיר ולא יותר מזה. אם אני יכול להוריד במחיר – אני אוריד למקסימום שאני יכול כדי להגביר את הסיכויים לעסקה. אם אני לא יכול – אציע לו להפחית מוצרים ו/או מכשירים מההצעה כדי להתקרב לתקציב שלו.",
      2: "יש לקוחות שצריכים יותר בטחון ברכישה מאחרים. אחזור על התכונות הבולטת של כל מוצר, של היצרן, של התועלות, אשתף אותו בביקורות על המוצרים, ובעדויות עלינו. בנוסף, אראה לו את הפער בין כמה שהיה אמור לעלות לו לבין ההצעה המותאמת שקיבל. אם אחרי כל זה עדיין יקר לו – הוא כנראה ציפה לתוצאה לא ריאלית. אשקף לו את זה ואשאל אותו מה הוא רוצה לעשות עכשיו.",
      3: "אשאל אותו למה בכלל הוא רוצה מטבח חוץ, ולמה בחר דווקא במוצרים ובמכשירים שבחר. אגיד לו שהוא יכול לבחור בחלופות זולות יותר, אבל אדגיש שזה בד\"כ מגיע עם מחיר – או תוצאות פחות טובות, או גרוע יותר – בלאי מואץ שיוביל לצורך בתיקונים או בהחלפה בתדירות גבוהה.",
      4: "אשאל אותו האם ההצעה שלנו גבוהה מדי, או שאין לו תקציב. בדרך הזו אבין אם באמת אין לו את התקציב – ואז הפוקוס שלי הוא על גובה ההצעה ו/או תנאי התשלום, או שיש לו את התקציב והוא פשוט לא מוכן לשלם כ\"כ הרבה על מה שאנחנו מציעים – ואז הפוקוס שלי יהיה על הערך הנתפש של תכולת ההצעה בעיניו.",
    },
  },
  3: {
    text: "אתה סוכן מכירות של חברה שמציעה תוכנה לניהול משימות.\n\nבמקביל לכל תהליכי המכירה האחרים (מול הלידים האחרים) – 2 חברות גדולות במיוחד כבר באמצע החודש אמרו לך שהן רוצות להתקדם על פי ההצעה שקיבלו ממך.\n\nכמה ימים לפני סוף החודש – שתיהן מודיעות לך שהן לא מתקדמות, כל אחת מסיבה אחרת. אחת עצרה כי היא החליטה לערוך שינוי פנימי עמוק ועד שהתהליך יסתיים היא לא מתקדמת, השניה קיבלה הצעה של מקורב למנכ\"ל.\n\nהעסקאות אבודות, למרות שפעלת כראוי.\n\nאיך תגיב?",
    options: {
      1: "אין מה לעשות. ככה זה במכירות. לעיתים עסקאות נסגרות ולעיתים לא. ממשיכים הלאה כי יש יעדים להשיג.",
      2: "למרות שפעלתי כראוי, אנסה לשחזר את כל מה שעשיתי כדי לחפש בכל זאת במה יכולתי להשתפר.",
      3: "אתקשר לאנשי הקשר בכל אחת מהחברות האלה ואבקש לדעת בכנות מה קרה ואיך יכלנו בכל זאת לסגור את העסקה. במקרה הטוב – אולי אצליח לשנות משהו ולהשאיר אותם במו\"מ. במקרה הרע – אלמד מזה ואשפר את עצמי.",
      4: "עסקאות גדולות דורשות יותר זמן והתעסקות, ולכן כשעסקה כזו נופלת – איתה גם כל המאמץ שהושקע. להבא אדאג לפזר את המאמצים שלי ולא להתמקד רק בעסקאות בסדר גודל כזה, כדי שהיעדים שלי לא ייפגעו.",
    },
  },
  4: {
    text: "אתם משמשים כסוכני מכירות בחברה שמציעה לימודי תעודה במקצועות מוזיקאליים – עורכי סאונד, מפיקים, מקליטים, רמיקסרים וכו'.\n\nתהליך המכירה שלכם כרוך ביצירת קשר טלפוני ראשוני עם מתעניין, וידוא התאמה – והזמנה לפגישה עם סיור בקמפוס הלימודים.\n\nיצרתם קשר ראשוני עם מתעניין שמתעקש איתכם שבמקום להטריח אותו לפגישה – תגידו לו את המחיר של הקורס בטלפון.\n\nאיך תגיבו?",
    options: {
      1: "אני מעדיף לעבוד עם לקוחות ענייניים, והבקשה שלו משרתת גם את האינטרס שלי, כי אם אין לו את התקציב – הוא יבזבז גם את הזמן שלי, ולא רק את של עצמו. אתן לו את המחיר ואמשיך בהתאם לתגובה ממנו.",
      2: "אם אנקוב במחיר מוקדם מדי, לא תהיה לו את התמורה שהוא יקבל מאיתנו בעד המחיר הזה כהשוואה, אלא רק את המחיר. מצד שני, אם אתעקש שיבוא מבלי להגיד לו את מה שהוא רוצה - הוא רק ייסגר יותר. לכן אנסה לרצות אותו עם טווח מחירים ואנסה להניע אותו להגיע לפגישה.",
      3: "אתן לו את המחיר ואגיד לו שעכשיו אומנם יש לו מחיר אבל אין לו רבע מושג מה הוא מקבל בתמורה למחיר הזה, והמידע הזה חיוני לו לשם השוואה וההבנה אם זה מתאים לו או לא, וכדי לקבל את המידע הזה – הוא מוזמן לפגישה.",
      4: "אשאל את הלקוח אם הוא ככה היה בוחר רופא מנתח, בשביל שיבין שיש רכישות שהמחיר בהם הוא לא השיקול המרכזי. אגיד לו שאנחנו לא הכי זולים, ואראה לו מקרים שבהם הבוגרים שלנו הצליחו יותר מאחרים.",
    },
  },
  5: {
    text: "אתם סוכני מכירות של מותג ידוע שמציע מנויים לחדרי כשר.\n\nלקוח עבר את תהליך המכירה שלכם, רכש מנוי, ואחרי חודש וחצי שלח לכם מייל שהוא מבקש לבטל את המנוי כי לטענתו הבטחתם לו משהו ולא קיימתם (וזה לא נכון).\n\nאיך תגיבו?",
    options: {
      1: "אני ישר כמו פלס, ויש לא מעט אנשים שמחפשים איך למצוץ את המקסימום מכל מערכת. אחפש את תיעוד השיחות בינינו, אציג לו את החלקים הרלוונטיים, אגיד לו שהוא טועה ושלא אוכל לבטל לו את המנוי.",
      2: "אני ישר כמו פלס, ויש לא מעט אנשים שמחפשים איך למצוץ את המקסימום מכל מערכת. אחפש את תיעוד השיחות בינינו, ואבקש מהמנהל שלי שיראה אותם ללקוח. עם כל הכבוד, התפקיד שלי הוא לסגור עסקאות ולא לשמר לקוחות מבולבלים.",
      3: "למרות שזה לא התפקיד שלי, אפנה ללקוח ואשאל אותו מה בדיוק הוא זוכר, כי עברתי על התיעוד של השיחות בינינו ואין הבטחה כזו. אולי הוא הבין אותי לא נכון, אולי הוא מבלבל אותי עם מישהו אחר, ואולי הוא סתם מנסה להוציא ממני יותר.",
      4: "אפנה ללקוח ואגיד לו שבין אם זה נכון ובין אם לא – אשמח לדעת מה המטרה של מה שחסר לו ועליו הוא מתעקש עכשיו. זה יפתח שיחת מכירה מחדש, שבכל מקרה תסתיים בפתרון מדוייק יותר ללקוח, ותשאיר אותו מרוצה. זה אומנם כרוך בשיחה נוספת עם לקוח שכבר סיימתי איתו, אבל חשוב לי שהוא יהיה מרוצה.",
    },
  },
  6: {
    text: "אתם עובדים כסוכני מכירות של יבואן רכב מאוד פופולארי.\n\nלקוח מתקשר ואומר שהוא מנהל חטיבת ציי-רכב של חברה ציבורית שאינה מוכרת לכם, אומר שהחברה שבה עובד בוחנת אפשרות לרכוש 35 רכבים, ומתעקש שתגיעו לפגוש אותו במשרדים שלו (120 ק\"מ מכם), ביום שישי ב-10:00 בבוקר, ושסמנכ\"ל המכירות שלכם יצטרף לפגישה.\n\nאיך תגיבו?",
    options: {
      1: "אפנה למנהל שלי ללא דיחוי. אני לא מעוניין להיות האחראי הבלעדי לכך שעסקה כזו נופלת, וממילא הלקוח ביקש מעורבות ניהולית באופן מפורש.",
      2: "אגיד ללקוח שעם כל הכבוד, בין אם מדובר ברכב אחד, 50 או 500 – נשמח לארח אותו אצלנו, ולהפגיש אותו עם כל מי שהוא רוצה כאן, אבל אין לנו שום כוונה להוציא משלחת רמת דרג ועוד מחוץ לשעות הפעילות - על סמך נכונות בשיחה טלפונית.",
      3: "אשאל את הלקוח למה הוא מתעקש שנגיע אליו, ולמה הוא מתעקש על נוכחות סמנכ\"ל המכירות שלנו. אזכיר לו שסמנכ\"ל המכירות שלנו לרוב יושב במשרד, במזגן, ויוצא ונכנס לישיבות הנהלה, ואילו אני מנהל תהליכי מכירה באופן יומיומי, ולכן אני שולט בחומר, ואוכל לספק הרבה יותר מידע מסמנכ\"ל המכירות.",
      4: "אגיד ללקוח שהבקשה שלו מאוד חריגה, ואם זה חשוב לו – אני מציע שנתחיל בשיחת וידאו (זום) מקדימה, כך שכל הצדדים יוכלו להעריך איך כדאי להתקדם תוך שיתוף פעולה.",
    },
  },
  7: {
    text: "אתם ממלאים תפקיד של סוכן מכירות בחברה של ריהוט משרדי.\n\nלקוח מנהל איתכם תהליך מכירה יסודי, במסגרתו ביקש הצעה שהתכולה שבה מסתכמת בסך של 147,800 ₪.\n\nלאורך כל הדרך הוא משתף פעולה, לא מתווכח על מחירים ואפילו מוכן להעביר מקדמה.\n\nהעניין הוא – שבכל שבוע הוא מבקש לעדכן את ההצעה – להוריד קצת, להוסיף קצת.\n\nזו כבר ההצעה ה-6 שאתם מתבקשים לערוך ולשלוח לו.\n\nאיך תגיבו?",
    options: {
      1: "וואלה, בעסקה בשווי 147,800 ₪ - הוא יקבל כמה הצעות שהוא רוצה. אין לי כוונה לתת לו סיבה לשקול מחדש את העסקה איתנו.",
      2: "אתן ללקוח את משוואת התמחור לכל פריט, כדי שיוכל להבין את היקף ההזמנה שלו לבד, ואסכם איתו שכשיתגבש סופית – יפנה אליי ואפיק הצעה לטובת השלמת ההזמנה.",
      3: "למרות שהוא לא ביקש, אפנה ללקוח ואבקש ממנו לערב אותי בלבטים שמובילים אותו לערוך כל כך הרבה שינויים בהצעה. אגיד לו שזו למעשה המומחיות שלי ואשמח לעזור לו.",
      4: "גויסתי למכור, לא לביצוע לעבודות אדמיניסטרטיביות (שבאות על חשבון מכירות מול מתעניינים אחרים). אנסה לרמוז ללקוח שכל הצעה כזו גוזלת זמן, שבא על חשבון לקוחות אחרים, ואנסה להציע לו הטבה כלשהי לזמן מוגבל כדי להניע אותו להיסגר על עצמו.",
    },
  },
  8: {
    text: "אתם סוכני מכירות של חברת ביטוח גדולה ומוכרת.\n\nלקוח ביקש לקבל פרטים על ביטוח אחריות מקצועית עבור עצמו ועובדי המשרד שלו.\n\nהכל התנהל כשורה והלקוח רכש את הביטוח.\n\nבתום השיחה, שאלתם איך הוא מנהל את ההפרשות הסוציאליות לעובדים (שירות שגם אותו אתם יודעים להעניק), והוא ענה שיש לו סוכן ביטוח מתחרה שמטפל בזה והוא מרוצה ממנו.\n\nאיך תגיבו?",
    options: {
      1: "\"לגנוב\" לקוח ממתחרה זה לא מוסרי. אשיב שאני שמח בשבילו, ושאם ירצה לשמוע הצעה נגדית – אשמח לבחון זאת עבורו.",
      2: "יש לי יעדים להשיג. אשאל את הלקוח אם הוא מקבל אצל המתחרה את כל מה שמקבלים מבוטחים בחברה שאני עובד בה, במטרה \"לעזור\" לו להחליט לעבור אלינו.",
      3: "יש לי יעדים להשיג, אבל גם יש לי מוסריות. אנסה להוציא ממנו ממה הוא לא מרוצה, ואציע לו לקבל את זה מאיתנו.",
      4: "אמתין להתפתחות בשוק, ואתקשר אליו כשיש כזו כדי להפגין עליונות מקצועית, בשאיפה שיבין שאנחנו טובים יותר.",
    },
  },
  9: {
    text: "לקוח שמבריז/לא עונה.\n\nאתם סוכני מכירות בחברה ליעוץ פיננסי. ניהלתם שיחה ראשנית עם לקוח מושלם – הוא בעל עסק מצליח, מרוויח מצויין, ולא כ\"כ יודע איך לנהל את הכסף שלו נכון. ובנוסף להכל – הוא גר קרוב למשרדים שלכם.\n\nקבעתם איתו פגישה, והוא הבריז. התקשרתם, הוא התנצל בטענה שברח לו מהראש וביקש לקבוע שוב.\n\nקבעתם עוד פגישה, הוא שוב הבריז. התקשרתם, הוא התנצל, אמר שנכנס לו בלת\"ם חירום, וביקש לקבוע שוב.\n\nגם לפגישה השלישית הוא הבריז.\n\nאיך תגיבו?",
    options: {
      1: "הוא מביע עניין, עונה לטלפונים, והוא מבין שהוא לא בסדר כי הוא מתנצל. כל עוד יש נכונות בצד שלו – גם בצד שלי. אמשיך לנסות עד שיגיע.",
      2: "הוא מבריז כי הוא לא מחוייב. אגיד לו שלא אוכל לקבוע איתו שוב ללא איזושהי מקדמה מצדו.",
      3: "הוא מבריז כי הוא מרגיש שאין לו מה להפסיד. אגיד לו שאני מכין לו הטבה ייחודית, אבל שאוכל להעניק לו אותה רק אם יגיע לפגישה.",
      4: "הוא מבריז כי לא מספיק כואב לו. אגיד לו שאני מפסיק לנסות לקבוע איתו, וכשהתעדוף שלו ישתנה – אשמח לפגוש אותו. עדיף להשקיע זמן ומאמץ מול לידים עם צורך דחוף יותר.",
    },
  },
  10: {
    text: "מנהל מבקש שתנהל את המכירה בניגוד לאינטואיציה שלך.\n\nאתם סוכני מכירות של חברה שמציעה ליווי לירידה במשקל.\n\nהמנהל שלכם כבר כמה ימים אומר לכם שהוא שומע שיחות שלכם, ושנראה שאתם סוטים מהתסריט. הוא אומר שיש יותר מדי שיחות שבהן אתם מסיימים את השיחה כי הליד אומר לכם שהוא רוצה לשקול את הדברים, להתייעץ, להשוות - במקום ללחוץ איתו על הסיבות שבגינן הוא מעוניין לרדת במשקל ולסגור אותו על המקום.\n\nאיך תגיבו?",
    options: {
      1: "אבקש מהמנהל שלי סיוע בתרגולים וסימולציות – עד שאצליח לנהל את המכירה כמו שהוא מצפה ממני.",
      2: "אזכיר למנהל שגוייסתי כדי למכור, לא כדי לקרוא מתסריט כמו תוכי. אגיד לו שיש לי דרך לנהל את המכירות שלי, שאני בסה\"כ עומד ביעדים, ושאם זה לא מספיק לו – הוא יכול לשחרר אותי.",
      3: "אסביר למנהל שאני שולט בתסריט, אבל שאני מתאים את עצמי לכל לקוח, לכל סגנון שיחה, לכל סגנון תקשורת, ולכל הנסיבות. אגיד לו שאני מצפה ממנו לסמוך עליי שאם שיחררתי לקוח – הפעלתי שיקול דעת.",
      4: "ב-10 שיחות המכירה הבאות אפעל בדיוק לפי התסריט, ואשווה את התוצאות ל-10 המכירות שלפניהם – וכך יהיה ברור גם לי וגם למנהל שלי – מה עובד טוב יותר.",
    },
  },
  11: {
    text: "המנהל המתערב.\n\nאתם סוכני מכירות בחברה שמציעה פתרונות מחשוב לעסקים – מכירה ושירות.\n\nיצרתם קשר ראשוני עם אדם שהשאיר פרטים, ומסתבר שהוא סמנכ\"ל תפעול של חברה ציבורית ידועה ומוכרת, שמתעניין להחליף את הספק הקיים.\n\nמדובר בעסקה של כמה עשרות אלפי שקלים בחודש, עוד לפני חידוש ציוד ומערכות ראשוני בשווי של כמה מאות אלפים (אותם הלקוח הפוטנציאלי כבר גם ככה משלם למתחרה).\n\nהכימיה ביניכם מחשמלת, הלקוח שומע מכם את כל מה שיקווה לשמוע, וזה מתקדם לסגירה.\n\nהמנהל שלכם שמע על זה, וביקש להצטרף לשיחות האלה לאור מעמד וחשיבות העסקה מבחינה אסטרטגית לחברה.\n\nאלא שהכימיה איתו, איך לאמר, לא ממריאה.\n\nאתם מרגישים שהמעורבות של המנהל שלכם מרחיקה את הלקוח, ומתעורר אצלכם חשד שזה ישפיע על הסיכוי, ולכל הפחות על היקף העסקה.\n\nאיך תנהגו?",
    options: {
      1: "אפנה למנהל שלי ואדרוש שיפסיק להתערב. מעבר לחבלה בפוטנציאל העסקה לחברה שבה אני עובד, זו גם חבלה בעמלה שלי, ואף אחד לא יעמוד ביני לבין העמלה שלי.",
      2: "אמשיך בדיוק כמו שנהגתי עד כה. הוא המנהל, הוא אמור לדעת מה הוא עושה, יתכן שיש שיקולים שאני לא מודע להם שמניעים אותו, וממילא הוא אחראי לגורל העסקה הזו מהרגע שהוא התערב.",
      3: "אפנה ללקוח ואגיד לו שאני מרגיש שהוא לא מרוצה מהמעורבות של המנהל שלי, אבל שירגיש חופשי לחלוק איתי את הכל, ושאני מבטיח שבסופו של דבר אדאג שהוא יקבל את מה שהוא צריך.",
      4: "אפנה למנהל שלי ואביא לתשומת ליבו שזיהיתי שהלקוח פחות משתף פעולה מהרגע שהחליט להתערב, אשאל אותו איך הוא רוצה להמשיך ואפילו אציע כמה הצעות – אבל הוא המנהל, וההחלטה (ואחריות להשלכות שלה) – היא שלו.",
    },
  },
  12: {
    text: "רחוק מהיעד לקראת סוף החודש / שחיקה.\n\nאתם משמשים כסוכני מכירות של ביטוח נסיעות לחו\"ל. מכירה סופר קלה: לידים חמים, 9.90$ לכל יום בכיסוי מלא שכולל הטסה פרטית לניתוחי חירום בארץ.\n\nאחרי 8 חודשי עבודה מוצלחת במסגרתה עברתם את היעדים - בחודש האחרון לא משנה כמה אתם מנסים – פשוט לא הולך. אתם מוציאים יותר שיחות, מנהלים יותר תהליכים במקביל, נצמדים לתסריט... ומגרדים את היעד מלמטה.\n\nאיך תגיבו?",
    options: {
      1: "אז חודש אחד מתוך 8 אני כמעט מגיע ליעד. אז מה?? ככה זה במכירות, יש גם חודשים פחות טובים, ולא צריך להתרגש מזה. וזה היופי במכירות (אחד מהם) – גם אם הגעתי ליעדים וגם אם לא – בחודש הבא מתחילים מחדש.",
      2: "אני חווה שחיקה, וזה טבעי. אגש למנהל שלי, אסביר לו שאני חושד שאני חווה שחיקה, ואבקש ממנו סיוע – לצאת רגע לחופש לנקות את הראש, להוריד ממני עומס, לנתק אותי רגע מהתחרות – ואחזור חדש!",
      3: "ירידה בביצועים לא מתרחשת בוואקום, וסוכן מכירות שבד\"כ מגיע ליעדים לא סתם יורד בביצועים. אם זה קרה לי – זה גם צפוי לקרות לאחרים. אחפש איפה הכשל – הלידים לא מספיק טובים, היעדים לא ריאליים, התחרות התפתחה – משהו בוודאות קרה, וצריך להשתנות.",
      4: "ירידה בביצועים היא תופעה נפוצה, וממילא אחד מתחומי האחריות המרכזיים של מנהל מכירות הוא לסייע במקרים כאלה. אפנה למנהל שלי ואבקש סיוע – ניתוח שיחות, תרגולים, סימולציות. יש לו אינטרס לא פחות משלי שאחזור למסלול.",
    },
  },
  13: {
    text: "קמפיין ללידים מהעבר (קרים).\n\nגויסתם כסוכני מכירות לארגון שמציע ליווי להורים לילדים עם הפרעות קשב וריכוז.\n\nבחרתם במוקם העבודה הזה, בין היתר, כי עובדים על לידים חמים.\n\nכמה חודשים אחרי וכחלק ממדיניות של התייעלות, הארגון זיהה שכמות הלידים שלא סגרו הצטברה להיקף משמעותי, ולכן הנמיכה תקציבי שיווק כדי לפנות זמן לסוכני המכירות ליצור קשר עם לידים ישנים ולנסות לעניין אותם שוב, מתוך הבנה שמאז שהתעניינו – הארגון עדכן את השירותים שלו – שאולי היום יתאימו יותר.\n\nאיך תגיבו?",
    options: {
      1: "בחרתי את העבודה הזו כי אין לי סבלנות לדבר עם לידים קרים, ודחיתי הצעות אחרות בגלל זה. אגיד למנהל שלי שעם כל הכבוד – אני יודע להביא תוצאות מול לידים חמים (כמו שדאגתי להבהיר מהרגע הראשון) ושיוצא אותי מהמשימות האלה.",
      2: "נכון, זה לא היה חלק מהתפקיד שלי עד עכשיו - אבל זה מקום העבודה שלי, זה מה שהוא צריך, זה מה שהמנהל שלי ביקש – וזה מה שאעשה.",
      3: "לידים קרים זה אתגר, והרבה יותר מעניין אותי האתגר. זו הזדמנות לחזק את היכולת לנהל תהליכי מכירה מול לידים קרים, ואני ממילא ממשיך לקבל עמלות.",
      4: "בחרתי את העבודה הזו כי אני פחות טוב מול לידים קרים, ודחיתי הצעות אחרות בגלל זה. אפנה למנהל שלי ואבקש ממנו לקחת את זה בחשבון ולהנחות אותי איך להיכנס לזה מבלי שהשכר שלי ייפגע.",
    },
  },
  14: {
    text: "המנהל מבקש ממך שתסביר את הטענה שלך – למה הלידים לא טובים.\n\nאתם עובדים כסוכני מכירות בארגון שמציע קורסים בהיי-טק.\n\nב-3 השבועות האחרונים – אתם מקבלים לידים מזעזעים. חלק לא זוכרים שנרשמו, חלק \"רק רצו לקבל עוד מידע\", חלק לא ממש מבינים את הפתרון – וכל זה עוד לפני ההזויים שהשאירו פרטים בתקווה שתעזרו להם לגייס משקיע לרעיון \"המהפכני\" שלהם (\"הפייסבוק הבא\").\n\nפניתם למנהל שלכם, שאמר לכם שגם הוא מרגיש את זה, אבל הוא מתקשה להוכיח למחלקת השיווק שהבעיה היא בלידים ולא במכירות, וביקש שתעזרו לו.\n\nאיך תגיבו?",
    options: {
      1: "למחלקה יש מנהל. על אחת כמה וכמה אם גם הוא מרגיש את האתגר. לי משלמים כדי לנהל מכירות, לא כדי לערוך ניטור וניתוחים סטטיסטיים, שיבואו על חשבון המכירות (והמשכורת) שלי. אגיד לו שאשמח לדעת מה היה מקור הבעיה לכשיגלה אותה.",
      2: "הדרך היחידה להגיע לתובנות היא מחקר. אבנה שאלון קצר לכל ליד שאני מדבר איתו, עם שאלות כמו – למה פנית אלינו? מה ראית שהוביל אותך להתעניין בקורסים שלנו? אני כמובן אתן לך כל מידע שתרצה, רק מעניין אותי לדעת מה אתה כבר עכשיו יודע עלינו, על הקורסים שלנו, על התחום? במקביל לעדכון השגרתי בCRM של הארגון - אפתח לעצמי קובץ אקסל כדי לתעד את הלידים שאטפל בהם ואת התשובות שהם סיפקו. את הטבלה אציג למנהל שלי בתקווה שהיא תשמש אותו לויכוח מול מחלקת השיווק.",
      3: "לי משלמים כדי לנהל מכירות ולא כדי לפתור בעיות בלידים, ואף אחד לא מפצה אותי על הירידה באיכות הלידים. אוסיף לחלק הראשון בתסריט שלי שאלות קווליפיקציה (\"בחינת התאמה\") מול כל ליד כדי לבזבז כמה שפחות זמן על לידים לא מתאימים, וביתר הזמן – אפנה ללידים מהעבר (שהיו איכותיים יותר מהלידים הנוכחיים).",
      4: "מצד אחד – איכות הלידים היא לא הבעיה שלי. מצד שני – ההשלכות של הבעיה הזו כן, ואני מזכיר שאני והמנהל שלי באותה הסירה. אגיד לו שאני מעמיד את עצמי לרשותו ואסייע במה שיגיד.",
    },
  },
  15: {
    text: "פתרון חדש בחברה.\n\nאתם סוכנים מכירות בארגון מוביל שמציע מערכת CRM ידועה ומוכרת.\n\nבישיבת הצוות האחרונה, מנהל המכירות מודיע לכם שמחלקת הפיתוח סיימה פרוייקט שנמשך 4 שנים(!), במסגרתו כעת המערכת כוללת מודול BI משוכלל שמערב טכנולוגיית GAI, ואפשרות קוסטומיזציה מלאה בצד לקוח עם אינטגרציה ל-GitHub (אם לא הבנתם – זה בסדר, אתם חלק מהרוב – גם בסימולציה הזו...).\n\nמנהל המכירות שולח לכם קישור למסמך הדרכה פנימי שמחלקות הפיתוח והשיווק יצרו שכולל את כל המידע.\n\nפתחתם את הקישור, ואיך לאמר – לא בדיוק יצאתם חכמים יותר...\n\nאיך תנהגו?",
    options: {
      1: "אם הארגון לא יודע להדריך אותי כמו שצריך איך למכור את השעטנז הזה – אמשיך למכור בדיוק כמו עד עכשיו, ולאט לאט כשיצטברו הצלחות של אחרים – אלמד מזה גם.",
      2: "אני טיפוס כזה שאם אני נתקל במשהו שאני לא מבין – אני לא ישן בלילה עד שאני לא נהפך למומחה! ראשית אחקור את הביטויים ואת השימוש בהם בשגרה העסקית של השוק. לאחר מכן אבקש לפנות למחלקת הפיתוח כדי שתסביר לי את הייחודיות של הפיתוח שלהם ביחס לחלופות הקיימות כיום – ואז אבין למי זה מתאים ואיך לתקשר את זה. זה אומנם יבוא על חשבון המכירות שלי, אבל זה חשוב לי אישית.",
      3: "יש לי יעדים להשיג, ואני לא יכול להתעכב יותר מדי על ג'יבריש שאני לא מבין בו כלום. אבל יש לי \"קיצור דרך\" – אבקש ממחלקת השיווק להפיק מסמך הסבר נוסף, כזה שאוכל לשלוח ללקוחות, וככה אוסיף את המידע הזה ללקוח. אם לקוח ישאל שאלות – אעביר אותם למחלקת הפיתוח למענה. ככה גם רצף העבודה שלי לא נפגע, ואני גם לומד תוך כדי.",
      4: "זו עוד דוגמה טובה לסיבה שיש מנהל. אפנה למנהל שלי, אגיד לו שלמרות מסמך ההסבר – ממש לא ברור לי מה המודול החדש עושה ואיך מוכרים את זה, ואבקש ממנו לעזור לי עם זה.",
    },
  },
};

export function getStaticProfessionalSalesQuestionsPayloadByLocale(locale?: string) {
  const base = getStaticProfessionalSalesQuestionsPayload();
  if (!locale?.toLowerCase().startsWith("he")) {
    return base;
  }
  return base.map((q) => {
    const translated = STATIC_PROFESSIONAL_SALES_HEBREW_TEXT[q.questionId];
    if (!translated) return q;
    return {
      ...q,
      text: translated.text,
      options: q.options.map((opt) => ({
        ...opt,
        text: translated.options[opt.optionId] ?? opt.text,
      })),
    };
  });
}

export function validateStaticProfessionalSalesAnswers(answers: AssessmentAnswerInput[]): string | null {
  if (answers.length !== STATIC_PROFESSIONAL_SALES_QUESTION_COUNT) {
    return `Expected ${STATIC_PROFESSIONAL_SALES_QUESTION_COUNT} answers.`;
  }
  const seen = new Set<number>();
  for (const a of answers) {
    if (!Number.isInteger(a.questionId) || !Number.isInteger(a.optionId)) {
      return "Invalid answer payload.";
    }
    if (seen.has(a.questionId)) {
      return "Duplicate question in answers.";
    }
    seen.add(a.questionId);
    const q = questionById.get(a.questionId);
    if (!q) {
      return "Unknown question id.";
    }
    if (!q.options.some((o) => o.optionId === a.optionId)) {
      return "Invalid option for question.";
    }
  }
  for (let i = 1; i <= STATIC_PROFESSIONAL_SALES_QUESTION_COUNT; i += 1) {
    if (!seen.has(i)) {
      return "Missing answers for one or more questions.";
    }
  }
  return null;
}

export function scoreStaticProfessionalSalesAssessment(answers: AssessmentAnswerInput[]): {
  modelScores: ProfessionalSalesModelScores;
  rawAnswersJson: string;
} {
  const err = validateStaticProfessionalSalesAnswers(answers);
  if (err) {
    throw new Error(err);
  }
  const raw = emptyModelTotals();
  const resolved: { questionId: number; optionId: number; text: string }[] = [];
  for (const a of answers) {
    const q = questionById.get(a.questionId)!;
    const opt = q.options.find((o) => o.optionId === a.optionId)!;
    for (const key of PROFESSIONAL_SALES_MODEL_KEYS) {
      raw[key] += opt.w[key] ?? 0;
    }
    resolved.push({ questionId: a.questionId, optionId: a.optionId, text: opt.text });
  }
  const modelScores: ProfessionalSalesModelScores = {
    confidenceScore: toPercent(raw.confidenceScore, MAX_RAW_BY_MODEL.confidenceScore),
    objectionHandlingScore: toPercent(raw.objectionHandlingScore, MAX_RAW_BY_MODEL.objectionHandlingScore),
    proactivityScore: toPercent(raw.proactivityScore, MAX_RAW_BY_MODEL.proactivityScore),
    resilienceScore: toPercent(raw.resilienceScore, MAX_RAW_BY_MODEL.resilienceScore),
    communicationScore: toPercent(raw.communicationScore, MAX_RAW_BY_MODEL.communicationScore),
    processDisciplineScore: toPercent(raw.processDisciplineScore, MAX_RAW_BY_MODEL.processDisciplineScore),
    learningAgilityScore: toPercent(raw.learningAgilityScore, MAX_RAW_BY_MODEL.learningAgilityScore),
    empathyScore: toPercent(raw.empathyScore, MAX_RAW_BY_MODEL.empathyScore),
    assertivenessScore: toPercent(raw.assertivenessScore, MAX_RAW_BY_MODEL.assertivenessScore),
  };
  return {
    modelScores,
    rawAnswersJson: JSON.stringify({
      source: "static_professional_sales_v1",
      answers: resolved,
      rawTotals: raw,
      maxTotals: MAX_RAW_BY_MODEL,
    }),
  };
}
