import assert from 'node:assert/strict';
import test from 'node:test';
import {assistantVolumeRequest,isAssistantVolumeQuestion} from '../src/domain/assistantVolume.ts';

test('system volume asks for a missing or invalid level and accepts bounded explicit percentages',()=>{
 for(const prompt of ['adjust the volume','set the volume to -1%','set the volume to 101%','set the volume to 30.5%'])assert.deepEqual(assistantVolumeRequest(prompt),{kind:'clarification'});
 for(const percent of [0,30,100])assert.deepEqual(assistantVolumeRequest(`set the volume to ${percent}%`),{kind:'set',percent});
});

test('a bare percentage is recognized only as a reply to the volume clarification',()=>{
 assert.equal(assistantVolumeRequest('30%'),null);
 assert.deepEqual(assistantVolumeRequest('50',isAssistantVolumeQuestion('What volume level would you like?')),{kind:'set',percent:50});
 assert.equal(isAssistantVolumeQuestion('How many widgets would you like?'),false);
 assert.deepEqual(assistantVolumeRequest('把系统音量调到50%'),{kind:'set',percent:50});
 assert.deepEqual(assistantVolumeRequest('30%',true),{kind:'set',percent:30});
 for(const prompt of ['How do I set the volume to 30%?','set Firefox volume to 30%','lower the volume by 30%','set the volume to 30% and close Firefox'])assert.equal(assistantVolumeRequest(prompt,true),null);
});
