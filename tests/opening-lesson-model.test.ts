import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openingLessonEvidence,withGeneratedOpeningLesson} from '../src/openingLessonEvidence';
import {decodeOpeningLesson,decodeOpeningLessonRequest} from '../src/openingLessonProtocol';
import {validateBook} from '../src/openings';
import {openingCourse,openingReply,startOpeningStudy, type OpeningCourse} from '../src/openingCourses';
import {freePosition} from '../src/exploration';
import {createGame} from '../src/game';

const plans={white:'Keep pressure on d5.',black:'Support d5 and develop the c8-bishop.',watch:'Check who benefits before opening the center.'};

test('opening lessons use the canonical name and public routes without sending the recorded prefix',()=>{
 const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
 const name="Queen's Gambit Declined: Charousek Variation";
 const original=['d4','d5','c4','e6','Nc3','Be7','cxd5','exd5','Qa4+'];
 const course:OpeningCourse={name,intro:'',routes:[{id:'recorded-opening',recorded:true,name:'Recorded move order',idea:'',moves:original}]};
 const input=openingLessonEvidence(course,book)!;
 assert.equal(input.name,name);
 assert.deepEqual(input.anchor,original.slice(0,6));
 assert.ok(input.branches.length);
 assert.equal(JSON.stringify(input).includes('Qa4+'),false);
 const ideas=input.branches.map(branch=>({id:branch.id,idea:'Compare central tension with developing the bishop.'}));
 const output=decodeOpeningLesson(input,{...plans,branches:ideas,illustrations:[]})!;
 const next=withGeneratedOpeningLesson(course,input,output);
 assert.deepEqual(next.routes[0].moves,original);
 assert.equal(next.routes[0],course.routes[0]);
 assert.ok(next.routes.some(route=>route.modelIdea===ideas[0].idea));
 const state=startOpeningStudy(freePosition(createGame('w',1200),[],null),next);
 assert.match(openingReply(state,book,new Map(),'What are both sides’ plans?'),/White’s plan.*pressure on d5.*Black’s plan/s);
 assert.equal(decodeOpeningLesson(input,{...output,branches:[{id:'made-up',idea:'invented'}]}),null);
 assert.notEqual(decodeOpeningLesson(input,{...output,watch:input.branches[0].id})?.watch,input.branches[0].id);
});

test('model examples are replayed from the specified anchor and never replace reference lines',()=>{
 const input=decodeOpeningLessonRequest({name:'Open game',anchor:['e4','e5'],branches:[]})!;
 const output=decodeOpeningLesson(input,{...plans,branches:[],illustrations:[
  {moves:['Nf3','Nc6'],idea:'Develop while putting pressure on e5.'},
  {moves:['Qh8'],idea:'Illegal'},
 ]})!;
 assert.deepEqual(output.illustrations,[{moves:['Nf3','Nc6'],idea:'Develop while putting pressure on e5.'}]);
 assert.equal(decodeOpeningLessonRequest({name:'Open game',anchor:['e4','Qh4'],branches:[]}),null);
});

test('a transposed Kan Knight position has both reviewed plans and legal comparison lines before Ollama answers',()=>{
 const book=validateBook(JSON.parse(readFileSync(new URL('../public/opening-book.json',import.meta.url),'utf8')));
 const moves=['e4','c5','Nc3','e6','Nf3','a6','d4','cxd4','Nxd4','Qc7'];
 const course=openingCourse(moves,book)!;
 assert.equal(course.name,'Sicilian Defense: Kan Variation, Knight Variation');
 const input=openingLessonEvidence(course,book)!;
 assert.deepEqual(input.branches.map(branch=>branch.moves[9]),['Qc7','b5']);
 assert.ok(input.context?.some(text=>text.includes('Bb7')));
 const state=startOpeningStudy(freePosition(createGame('w',1200),[],null),course);
 assert.match(openingReply(state,book,new Map(),'What are the main ideas for both sides?'),/White’s plan.*Nc3 backs up e4.*Black’s plan.*Bb7/s);
});
