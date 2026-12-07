import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,formatNumber,prettyExpression} from '../src/domain/calculator.ts';

const close=(actual,expected,tolerance=1e-9)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} should be ${expected}`);

test('the calculator parser follows arithmetic precedence',()=>{
 assert.equal(calculate('2+3*4','DEG'),14);
 assert.equal(calculate('(2+3)*4','DEG'),20);
 assert.equal(calculate('10-4-3','DEG'),3);
 assert.equal(calculate('20/4/5','DEG'),1);
 close(calculate('2^3^2','DEG'),512);
 assert.equal(calculate('-2^2','DEG'),-4);
 close(calculate('2^-3','DEG'),0.125);
 assert.equal(calculate('5!','DEG'),120);
 close(calculate('50%','DEG'),0.5);
});

test('the calculator parser handles implicit multiplication and constants',()=>{
 assert.equal(calculate('2(3+4)','DEG'),14);
 close(calculate('2π','DEG'),2*Math.PI);
 close(calculate('2pi','DEG'),2*Math.PI);
 close(calculate('2e','DEG'),2*Math.E);
 close(calculate('sin(30)2','DEG'),1);
});

test('trigonometry respects the degree and radian modes',()=>{
 close(calculate('sin(30)','DEG'),0.5);
 close(calculate('cos(60)','DEG'),0.5);
 close(calculate('sin(pi/2)','RAD'),1);
 close(calculate('asin(0.5)','DEG'),30);
 close(calculate('atan(1)','RAD'),Math.PI/4);
});

test('the calculator supports logs, roots, reciprocals, and the last answer',()=>{
 assert.equal(calculate('sqrt(81)','DEG'),9);
 assert.equal(calculate('log(1000)','DEG'),3);
 close(calculate('ln(e)','DEG'),1);
 assert.equal(calculate('2^-1','DEG'),0.5);
 assert.equal(calculate('Ans+1','DEG',41),42);
});

test('the calculator rejects invalid or unsafe expressions',()=>{
 assert.throws(()=>calculate('(1+2','DEG'),/closing parenthesis/);
 assert.throws(()=>calculate('1+2)','DEG'),/Unexpected/);
 assert.throws(()=>calculate('factorial(5)','DEG'),/Unknown name/);
 assert.throws(()=>calculate('alert(1)','DEG'),/Unknown name/);
 assert.throws(()=>calculate('4.5!','DEG'),/whole number/);
 assert.throws(()=>calculate('171!','DEG'),/whole number/);
 assert.throws(()=>calculate('','DEG'),/incomplete/);
});

test('numbers are formatted for a calculator display',()=>{
 assert.equal(formatNumber(0.1+0.2),'0.3');
 assert.equal(formatNumber(0),'0');
 assert.equal(formatNumber(-0),'0');
 assert.equal(formatNumber(1/3),'0.333333333333');
 assert.equal(formatNumber(1e13),'1e13');
 assert.equal(formatNumber(1e-10),'1e-10');
 assert.equal(formatNumber(Number.POSITIVE_INFINITY),'Error');
});

test('the expression display uses calculator symbols',()=>{
 assert.equal(prettyExpression('sqrt(9)*2-1/2'),'√(9)×2−1÷2');
});
