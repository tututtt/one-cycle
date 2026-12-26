// One reusable assertion. Compile with -P witness.MODE=0 -P witness.RULE=2
// RULE = 0 FLOW, 1 PIPE, 2 SWAP, 3 WAIT, 4 KILL, 5 DRAIN.
`timescale 1ns/1ps
module witness #(parameter integer MODE=0, parameter integer RULE=2);
 reg clk=0,reset=1,flush=0,in_valid=0,out_ready=0;
 reg [7:0] in_data=0;
 wire in_ready,out_valid,full;
 wire [7:0] out_data,saved;
 slot #(.MODE(MODE)) dut(.*);
 task automatic tick;
   begin #5 clk=1; #5 clk=0; end
 endtask
 reg actual,expected;
 initial begin
   if (RULE<0 || RULE>5 || MODE<0 || MODE>7) $fatal(1, "parameter outside contract");
   tick(); reset=0; in_valid=1; in_data=8'hA1;
   if (RULE>=2) begin
     tick();
     if(full!==1 || saved!==8'hA1) $fatal(1,"probe precondition failed");
     in_data=8'hB2;
   end
   if(RULE>=4) begin flush=1; in_valid=0; in_data=0; end
   out_ready=1;
   #4;
   actual=(RULE==2 || RULE==3) ? in_ready : out_valid;
   expected=(RULE==0 || RULE==2 || RULE==5);
   $display("OBS MODE=%0d RULE=%0d t=%0d expected=%b observed=%b",MODE,RULE,$time+1,expected,actual);
   if(actual!==expected) $fatal(1,"contract mismatch");
   #1 clk=1; #1;
   if((RULE==2 || RULE==1) && (full!==1 || saved!==in_data)) $fatal(1,"stored word mismatch");
   if(RULE!=2 && RULE!=1 && full!==0) $fatal(1,"unexpected resident word");
   $display("PASS");
   $finish;
 end
endmodule
